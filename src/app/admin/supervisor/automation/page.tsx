"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Zap,
  MessageSquareText,
  Bot,
  Clock,
  Megaphone,
  Plus,
  Trash2,
  Save,
  Play,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { Header } from '@/components/admin/dashboard/Header';
import { CustomSelect } from '@/components/ui/CustomSelect';
import {
  adminOpsService,
  CannedResponseItem,
  AutoReplySettings,
  SlaCategoryPolicyItem,
  AppAnnouncementItem,
} from '@/services/adminOpsService';

type AutomationTab = 'CANNED' | 'AUTO_REPLY' | 'SLA' | 'BROADCAST';

function AutomationContent() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AutomationTab>('CANNED');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  // --- 1. Canned Responses state ---
  const [canned, setCanned] = useState<CannedResponseItem[]>([]);
  const [cannedForm, setCannedForm] = useState({ shortcut: '', title: '', category: 'GENERAL', content: '' });
  const [savingCanned, setSavingCanned] = useState(false);

  // --- 2. Auto-Reply state ---
  const [autoReply, setAutoReply] = useState<AutoReplySettings | null>(null);
  const [savingAutoReply, setSavingAutoReply] = useState(false);

  // --- 3. SLA Policies state ---
  const [slaPolicies, setSlaPolicies] = useState<SlaCategoryPolicyItem[]>([]);
  const [savingSlaId, setSavingSlaId] = useState<string | null>(null);
  const [checkingEscalation, setCheckingEscalation] = useState(false);

  // --- 4. App Broadcasts state ---
  const [announcements, setAnnouncements] = useState<AppAnnouncementItem[]>([]);
  const [annForm, setAnnForm] = useState({
    title: '',
    body: '',
    targetAudience: 'ALL' as 'ALL' | 'CUSTOMERS' | 'OWNERS',
    priority: 'INFO' as 'INFO' | 'IMPORTANT' | 'MAINTENANCE',
    startsAt: '',
    endsAt: '',
  });
  const [savingAnn, setSavingAnn] = useState(false);

  const loadAll = useCallback(async () => {
    const [cRes, arRes, slaRes, annRes] = await Promise.allSettled([
      adminOpsService.listCannedResponses(),
      adminOpsService.getAutoReplySettings('ALL'),
      adminOpsService.listSlaPolicies(),
      adminOpsService.listAnnouncements(),
    ]);
    if (cRes.status === 'fulfilled') setCanned(cRes.value);
    if (arRes.status === 'fulfilled') setAutoReply(arRes.value);
    if (slaRes.status === 'fulfilled') setSlaPolicies(slaRes.value);
    if (annRes.status === 'fulfilled') setAnnouncements(annRes.value);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Handlers
  const handleCreateCanned = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cannedForm.shortcut.trim() || !cannedForm.title.trim() || !cannedForm.content.trim()) return;
    setSavingCanned(true);
    try {
      await adminOpsService.createCannedResponse(cannedForm);
      setCannedForm({ shortcut: '', title: '', category: 'GENERAL', content: '' });
      setCanned(await adminOpsService.listCannedResponses());
      showToast('ok', 'Canned response template added.');
    } catch (err: any) {
      showToast('err', err.message || 'Failed to add template.');
    } finally {
      setSavingCanned(false);
    }
  };

  const handleDeleteCanned = async (id: string) => {
    try {
      await adminOpsService.deleteCannedResponse(id);
      setCanned((prev) => prev.filter((c) => c.id !== id));
      showToast('ok', 'Template deleted.');
    } catch (err: any) {
      showToast('err', err.message || 'Failed to delete template.');
    }
  };

  const handleSaveAutoReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!autoReply) return;
    setSavingAutoReply(true);
    try {
      const updated = await adminOpsService.updateAutoReplySettings({
        channel: 'ALL',
        isEnabled: autoReply.isEnabled,
        greetingMessage: autoReply.greetingMessage,
        outsideHoursMsg: autoReply.outsideHoursMsg || '',
        operatingStart: autoReply.operatingStart,
        operatingEnd: autoReply.operatingEnd,
      });
      setAutoReply(updated);
      showToast('ok', 'Auto-reply settings saved.');
    } catch (err: any) {
      showToast('err', err.message || 'Failed to save auto-reply.');
    } finally {
      setSavingAutoReply(false);
    }
  };

  const handleSaveSla = async (pol: SlaCategoryPolicyItem) => {
    setSavingSlaId(pol.id);
    try {
      await adminOpsService.upsertSlaPolicy({
        categoryKey: pol.categoryKey,
        categoryLabel: pol.categoryLabel,
        firstResponseMinutes: pol.firstResponseMinutes,
        resolutionMinutes: pol.resolutionMinutes,
        autoEscalateMinutes: pol.autoEscalateMinutes,
        isActive: pol.isActive,
      });
      showToast('ok', `SLA policy "${pol.categoryLabel}" updated.`);
    } catch (err: any) {
      showToast('err', err.message || 'Failed to save SLA policy.');
    } finally {
      setSavingSlaId(null);
    }
  };

  const handleRunEscalation = async () => {
    setCheckingEscalation(true);
    try {
      const res = await adminOpsService.runSlaEscalationCheck();
      showToast('ok', `Checked ${res.checked} open tickets. ${res.escalatedCount} escalated to supervisors.`);
    } catch (err: any) {
      showToast('err', err.message || 'Escalation check failed.');
    } finally {
      setCheckingEscalation(false);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annForm.title.trim() || !annForm.body.trim()) return;
    setSavingAnn(true);
    try {
      await adminOpsService.createAnnouncement({
        title: annForm.title.trim(),
        body: annForm.body.trim(),
        targetAudience: annForm.targetAudience,
        priority: annForm.priority,
        startsAt: annForm.startsAt || null,
        endsAt: annForm.endsAt || null,
        isActive: true,
      });
      setAnnForm({ title: '', body: '', targetAudience: 'ALL', priority: 'INFO', startsAt: '', endsAt: '' });
      setAnnouncements(await adminOpsService.listAnnouncements());
      showToast('ok', 'App announcement published.');
    } catch (err: any) {
      showToast('err', err.message || 'Failed to publish announcement.');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleToggleAnnouncement = async (ann: AppAnnouncementItem) => {
    try {
      await adminOpsService.updateAnnouncement(ann.id, { isActive: !ann.isActive });
      setAnnouncements(await adminOpsService.listAnnouncements());
    } catch (err: any) {
      showToast('err', err.message || 'Failed to update announcement.');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await adminOpsService.deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      showToast('ok', 'Announcement deleted.');
    } catch (err: any) {
      showToast('err', err.message || 'Failed to delete announcement.');
    }
  };

  const tabs: Array<{ id: AutomationTab; label: string; icon: any }> = [
    { id: 'CANNED', label: 'Canned Responses', icon: MessageSquareText },
    { id: 'AUTO_REPLY', label: 'Auto-Reply', icon: Bot },
    { id: 'SLA', label: 'SLA Rules', icon: Clock },
    { id: 'BROADCAST', label: 'App Broadcasts', icon: Megaphone },
  ];

  return (
    <main className="w-full bg-[#F8FAFB] min-h-screen pb-24 md:pb-8">
      <Header
        userName={user?.name || 'Admin Supervisor'}
        userRole={user?.role || 'ADMIN_SPV'}
        avatarUrl="/assets/avatars/starter-photo-profile.jpg"
        onLogout={async () => {
          await logout();
          router.push('/login');
        }}
      />

      <div className="px-3 sm:px-6 pt-1 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight flex items-center gap-2">
              <Zap className="w-5 h-5 text-[#00A896]" />
              CS Automation &amp; Broadcasts
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Manage reply templates, auto-responder operating hours, SLA thresholds, and mobile app announcements
            </p>
          </div>
        </div>

        {toast && (
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
              toast.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Tab Strip */}
        <div className="flex flex-wrap gap-1.5 bg-white border border-gray-200/90 rounded-xl p-1.5 shadow-2xs">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00A896] text-white shadow-xs'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: CANNED RESPONSES */}
        {activeTab === 'CANNED' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <form
              onSubmit={handleCreateCanned}
              className="lg:col-span-5 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs space-y-3 h-fit"
            >
              <h2 className="text-sm font-bold text-gray-900">New Reply Template</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Shortcut</label>
                  <input
                    type="text"
                    required
                    value={cannedForm.shortcut}
                    onChange={(e) => setCannedForm({ ...cannedForm, shortcut: e.target.value })}
                    placeholder="/refund"
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 text-xs"
                  />
                </div>
                <CustomSelect
                  label="Category"
                  size="sm"
                  value={cannedForm.category}
                  onChange={(val) => setCannedForm({ ...cannedForm, category: val })}
                  options={[
                    { value: 'GENERAL', label: 'General' },
                    { value: 'PAYMENT', label: 'Payment / Refund' },
                    { value: 'KYC', label: 'KYC Verification' },
                    { value: 'ORDER', label: 'Orders' },
                    { value: 'SECURITY', label: 'Account Security' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={cannedForm.title}
                  onChange={(e) => setCannedForm({ ...cannedForm, title: e.target.value })}
                  placeholder="Refund Processing Timeline"
                  className="w-full h-9 px-3 rounded-lg border border-gray-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Message Content</label>
                <textarea
                  rows={4}
                  required
                  value={cannedForm.content}
                  onChange={(e) => setCannedForm({ ...cannedForm, content: e.target.value })}
                  placeholder="Hi! Your refund request is currently being processed and will arrive within 1-3 business days..."
                  className="w-full p-3 rounded-lg border border-gray-200 text-xs resize-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingCanned}
                className="w-full h-9 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {savingCanned ? 'Saving...' : 'Add Template'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-900">Saved Templates ({canned.length})</h2>
                <span className="text-[11px] text-gray-500">Available in Live Chat Inbox</span>
              </div>
              <div className="divide-y divide-gray-100">
                {canned.length === 0 ? (
                  <p className="p-8 text-center text-xs text-gray-400">No canned responses yet.</p>
                ) : (
                  canned.map((item) => (
                    <div key={item.id} className="p-4 flex items-start justify-between gap-3 hover:bg-gray-50/60">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 font-mono text-[11px] font-bold border border-teal-200">
                            {item.shortcut}
                          </span>
                          <span className="text-xs font-bold text-gray-900">{item.title}</span>
                          <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-semibold">
                            {item.category}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 mt-1.5 whitespace-pre-wrap">{item.content}</p>
                        <p className="text-[10px] text-gray-400 mt-1">Used {item.usageCount} times</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCanned(item.id)}
                        className="p-1.5 rounded-lg border border-gray-200 hover:bg-rose-50 text-gray-400 hover:text-rose-600 cursor-pointer shrink-0"
                        title="Delete template"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AUTO-REPLY */}
        {activeTab === 'AUTO_REPLY' && autoReply && (
          <form
            onSubmit={handleSaveAutoReply}
            className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-2xs max-w-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-900">First-Message Auto-Responder</h2>
                <p className="text-xs text-gray-500">
                  Variables supported: <code className="text-teal-700">{'{name}'}</code>,{' '}
                  <code className="text-teal-700">{'{ticket_id}'}</code>,{' '}
                  <code className="text-teal-700">{'{category}'}</code>,{' '}
                  <code className="text-teal-700">{'{start}'}</code>,{' '}
                  <code className="text-teal-700">{'{end}'}</code>
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoReply.isEnabled}
                  onChange={(e) => setAutoReply({ ...autoReply, isEnabled: e.target.checked })}
                  className="rounded border-gray-300 text-[#00A896] focus:ring-[#00A896]"
                />
                Enabled
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Operating Start (WIB)</label>
                <input
                  type="time"
                  value={autoReply.operatingStart}
                  onChange={(e) => setAutoReply({ ...autoReply, operatingStart: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-gray-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Operating End (WIB)</label>
                <input
                  type="time"
                  value={autoReply.operatingEnd}
                  onChange={(e) => setAutoReply({ ...autoReply, operatingEnd: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-gray-200 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Online Greeting Message</label>
              <textarea
                rows={3}
                value={autoReply.greetingMessage}
                onChange={(e) => setAutoReply({ ...autoReply, greetingMessage: e.target.value })}
                className="w-full p-3 rounded-lg border border-gray-200 text-xs resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Outside Operating Hours Message</label>
              <textarea
                rows={3}
                value={autoReply.outsideHoursMsg || ''}
                onChange={(e) => setAutoReply({ ...autoReply, outsideHoursMsg: e.target.value })}
                className="w-full p-3 rounded-lg border border-gray-200 text-xs resize-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingAutoReply}
                className="h-9 px-4 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingAutoReply ? 'Saving...' : 'Save Auto-Reply Settings'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: SLA POLICIES */}
        {activeTab === 'SLA' && (
          <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-4 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900">SLA Targets &amp; Auto-Escalation by Category</h2>
                <p className="text-xs text-gray-500">
                  Tickets exceeding the auto-escalate threshold notify Admin Supervisors automatically
                </p>
              </div>
              <button
                type="button"
                disabled={checkingEscalation}
                onClick={handleRunEscalation}
                className="h-8 px-3 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <Play className="w-3.5 h-3.5" />
                {checkingEscalation ? 'Checking...' : 'Run Escalation Check Now'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs text-gray-800">
                <thead className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">First Response (min)</th>
                    <th className="px-4 py-2.5">Resolution (min)</th>
                    <th className="px-4 py-2.5">Auto-Escalate (min)</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {slaPolicies.map((pol, idx) => (
                    <tr key={pol.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900">{pol.categoryLabel}</p>
                        <p className="text-[10px] font-mono text-gray-400">{pol.categoryKey}</p>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={1}
                          value={pol.firstResponseMinutes}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 1;
                            setSlaPolicies((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, firstResponseMinutes: val } : p))
                            );
                          }}
                          className="w-24 h-8 px-2.5 rounded-lg border border-gray-200 text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={5}
                          value={pol.resolutionMinutes}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 5;
                            setSlaPolicies((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, resolutionMinutes: val } : p))
                            );
                          }}
                          className="w-24 h-8 px-2.5 rounded-lg border border-gray-200 text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={5}
                          value={pol.autoEscalateMinutes}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 5;
                            setSlaPolicies((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, autoEscalateMinutes: val } : p))
                            );
                          }}
                          className="w-24 h-8 px-2.5 rounded-lg border border-gray-200 text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={savingSlaId === pol.id}
                          onClick={() => handleSaveSla(pol)}
                          className="px-3 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3 h-3" />
                          {savingSlaId === pol.id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: APP BROADCASTS */}
        {activeTab === 'BROADCAST' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <form
              onSubmit={handleCreateAnnouncement}
              className="lg:col-span-5 bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs space-y-3 h-fit"
            >
              <h2 className="text-sm font-bold text-gray-900">Publish App Announcement</h2>
              <p className="text-[11px] text-gray-500">
                Active announcements are served live via <code className="text-teal-700">/api/v1/admin/announcements/public/active</code>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <CustomSelect<'ALL' | 'CUSTOMERS' | 'OWNERS'>
                  label="Target Audience"
                  size="sm"
                  value={annForm.targetAudience}
                  onChange={(val) => setAnnForm({ ...annForm, targetAudience: val })}
                  options={[
                    { value: 'ALL', label: 'All Users' },
                    { value: 'CUSTOMERS', label: 'Customers Only' },
                    { value: 'OWNERS', label: 'Merchants / Owners' },
                  ]}
                />
                <CustomSelect<'INFO' | 'IMPORTANT' | 'MAINTENANCE'>
                  label="Priority"
                  size="sm"
                  value={annForm.priority}
                  onChange={(val) => setAnnForm({ ...annForm, priority: val })}
                  options={[
                    { value: 'INFO', label: 'Info', dotClass: 'bg-teal-500' },
                    { value: 'IMPORTANT', label: 'Important', dotClass: 'bg-amber-500' },
                    { value: 'MAINTENANCE', label: 'Maintenance', dotClass: 'bg-rose-500' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  placeholder="Scheduled QRIS Maintenance Tonight"
                  className="w-full h-9 px-3 rounded-lg border border-gray-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Announcement Message</label>
                <textarea
                  rows={4}
                  required
                  value={annForm.body}
                  onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                  placeholder="Write the banner message shown to mobile app users..."
                  className="w-full p-3 rounded-lg border border-gray-200 text-xs resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Starts At (Optional)</label>
                  <input
                    type="datetime-local"
                    value={annForm.startsAt}
                    onChange={(e) => setAnnForm({ ...annForm, startsAt: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Ends At (Optional)</label>
                  <input
                    type="datetime-local"
                    value={annForm.endsAt}
                    onChange={(e) => setAnnForm({ ...annForm, endsAt: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAnn}
                className="w-full h-9 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Megaphone className="w-3.5 h-3.5" />
                {savingAnn ? 'Publishing...' : 'Publish Announcement'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-900">Broadcast History ({announcements.length})</h2>
              </div>
              <div className="divide-y divide-gray-100">
                {announcements.length === 0 ? (
                  <p className="p-8 text-center text-xs text-gray-400">No announcements published yet.</p>
                ) : (
                  announcements.map((ann) => (
                    <div key={ann.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-gray-900">{ann.title}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700">
                            {ann.targetAudience}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              ann.priority === 'MAINTENANCE'
                                ? 'bg-rose-50 text-rose-700'
                                : ann.priority === 'IMPORTANT'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {ann.priority}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              ann.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {ann.isActive ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 mt-1.5 whitespace-pre-wrap">{ann.body}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAnnouncement(ann)}
                          title={ann.isActive ? 'Pause announcement' : 'Activate announcement'}
                          className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
                        >
                          {ann.isActive ? (
                            <Ban className="w-3.5 h-3.5 text-amber-600" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(ann.id)}
                          title="Delete announcement"
                          className="p-1.5 rounded-lg border border-gray-200 hover:bg-rose-50 text-gray-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function AdminAutomationPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'C_LEVEL', 'CMO']}>
      <AutomationContent />
    </RoleGuard>
  );
}
