"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Store,
} from 'lucide-react';
import {
  appAccountsApi,
  type AppAccountAuditLog,
  type AppAccountDetail,
  type ReasonCategory,
} from '@/constants/api/admin/appAccounts';
import {
  AppAccountRoleBadge,
  AppAccountStatusBadge,
} from './AppAccountStatusBadge';
import { KycDetailSkeleton } from '@/components/ui/Skeleton';
import { usePermission } from '@/hooks/usePermission';
import { InternalNotesPanel } from '@/components/admin/common/InternalNotesPanel';

interface DropdownOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  dotClass?: string;
  disabled?: boolean;
}

interface CleanDropdownProps<T extends string> {
  label: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
}

function CleanDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
}: CleanDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-xs font-medium text-gray-600 mb-1.5">
        {label}
      </label>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2.5 text-left text-sm transition-all cursor-pointer ${
          open
            ? 'border-[#00A896] ring-2 ring-[#00A896]/15'
            : 'border-gray-200 hover:border-gray-300'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected?.dotClass && (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${selected.dotClass}`}
            />
          )}
          <span className="font-medium text-gray-900 truncate">
            {selected?.label}
          </span>
          {selected?.description && (
            <span className="text-xs text-gray-400 truncate hidden sm:inline">
              • {selected.description}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#00A896]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 rounded-xl border border-gray-200 bg-white py-1.5 shadow-lg shadow-gray-900/5 z-30"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={opt.disabled}
                onClick={() => {
                  if (opt.disabled) return;
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left transition-colors ${
                  opt.disabled
                    ? 'opacity-45 cursor-not-allowed bg-gray-50/50'
                    : isSelected
                      ? 'bg-teal-50/60 cursor-pointer'
                      : 'hover:bg-gray-50 cursor-pointer'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {opt.dotClass && (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${opt.dotClass}`}
                    />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        isSelected ? 'text-[#008f80]' : 'text-gray-900'
                      }`}
                    >
                      {opt.label}
                    </div>
                    {opt.description && (
                      <div className="text-[11px] text-gray-500 leading-snug">
                        {opt.description}
                      </div>
                    )}
                  </div>
                </div>
                {isSelected && (
                  <Check className="w-4 h-4 text-[#00A896] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const REASON_OPTIONS: DropdownOption<ReasonCategory>[] = [
  { value: 'FRAUD', label: 'Fraud / Scam' },
  { value: 'SPAM', label: 'Spam' },
  { value: 'POLICY_VIOLATION', label: 'Policy Violation' },
  { value: 'KYC_MISMATCH', label: 'KYC Mismatch' },
  { value: 'USER_REQUEST', label: 'User Request' },
  { value: 'OTHER', label: 'Other' },
];

function formatDate(v?: string) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

interface AppAccountDetailViewProps {
  accountId: string;
  backHref: string;
  readOnly?: boolean;
}

export function AppAccountDetailView({
  accountId,
  backHref,
  readOnly = false,
}: AppAccountDetailViewProps) {
  const { isCLevel } = usePermission();
  const canBanPermanent = isCLevel();
  const [detail, setDetail] = useState<AppAccountDetail | null>(null);
  const [auditLogs, setAuditLogs] = useState<AppAccountAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Status moderation state
  const [targetStatus, setTargetStatus] = useState<'active' | 'suspended' | 'banned'>('suspended');
  const [reasonCategory, setReasonCategory] = useState<ReasonCategory>('POLICY_VIOLATION');
  const [reasonDetail, setReasonDetail] = useState('');
  const [blockIdentity, setBlockIdentity] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await appAccountsApi.getAccountDetail(accountId);
      setDetail(data);

      if (data.status === 'active') {
        setTargetStatus('suspended');
      } else {
        setTargetStatus('active');
      }

      if (Array.isArray(data.auditLogs) && data.auditLogs.length > 0) {
        setAuditLogs(data.auditLogs);
      } else if (!readOnly) {
        try {
          const logs = await appAccountsApi.getAuditLogs(accountId);
          setAuditLogs(logs);
        } catch {
          // Ignore if audit logs endpoint returns 403 or empty
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load account details');
    } finally {
      setLoading(false);
    }
  }, [accountId, readOnly]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStatusChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reasonDetail.trim().length < 5) {
      setError('Reason details must be at least 5 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const res = await appAccountsApi.updateAccountStatus(accountId, {
        status: targetStatus,
        reasonCategory,
        reasonDetail: reasonDetail.trim(),
        blockIdentity: targetStatus === 'banned' ? blockIdentity : false,
      });
      setFeedback(
        res?.message || `Account status successfully updated to ${targetStatus}.`
      );
      setReasonDetail('');
      setBlockIdentity(false);
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account status');
    } finally {
      setSubmitting(false);
    }
  };

  const suspendPoints = detail?.suspendPoints ?? 0;
  const suspendDurationLabel =
    suspendPoints === 0
      ? 'Duration: 1 Week (7 days)'
      : suspendPoints === 1
        ? 'Duration: 2 Weeks (14 days)'
        : 'Auto Permanent Ban (3rd Suspend)';

  const statusOptions: DropdownOption<'active' | 'suspended' | 'banned'>[] = [
    {
      value: 'active',
      label: 'Active',
      description: 'Reactivate account',
      dotClass: 'bg-emerald-500',
    },
    {
      value: 'suspended',
      label: 'Suspended',
      description:
        detail?.status === 'suspended'
          ? 'Locked — account is currently suspended'
          : suspendDurationLabel,
      dotClass: 'bg-amber-500',
      disabled: detail?.status === 'suspended',
    },
    ...(canBanPermanent
      ? [
          {
            value: 'banned' as const,
            label: 'Banned',
            description: 'Permanent ban (C-Level only)',
            dotClass: 'bg-rose-500',
          },
        ]
      : []),
  ];

  return (
    <main className="w-full bg-gray-50/40 min-h-screen p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-gray-500" />
            Back
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">User Account Details</h1>
            <p className="text-xs text-gray-500 font-mono mt-0.5">
              {accountId}
              {readOnly ? ' • Read-Only (Personal data masked)' : ''}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-xl px-4 py-3">
          {feedback}
        </div>
      )}

      {loading ? (
        <KycDetailSkeleton />
      ) : detail ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Columns: Profile, Businesses, Audit Trail */}
          <div className="lg:col-span-2 space-y-5">
            {/* Profile Card */}
            <section className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-gray-900">Account Information</h2>
                <div className="flex items-center gap-2.5">
                  <AppAccountRoleBadge role={detail.role} />
                  <span className="h-3.5 w-px bg-gray-200" />
                  <AppAccountStatusBadge status={detail.status} />
                </div>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 p-5 text-sm">
                <div>
                  <dt className="text-xs text-gray-500">Full Name</dt>
                  <dd className="font-semibold text-gray-900 mt-0.5">
                    {detail.fullName || detail.name || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Username</dt>
                  <dd className="font-medium text-gray-800 mt-0.5">
                    {detail.username ? `@${detail.username}` : '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Email</dt>
                  <dd className="font-medium text-gray-800 mt-0.5">{detail.email || '-'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Phone Number</dt>
                  <dd className="font-medium text-gray-800 mt-0.5">
                    {detail.phoneNumber || detail.phone || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Registered On</dt>
                  <dd className="text-gray-700 mt-0.5">{formatDate(detail.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Last Login</dt>
                  <dd className="text-gray-700 mt-0.5">{formatDate(detail.lastLoginAt)}</dd>
                </div>
              </dl>
            </section>

            {/* Related Businesses (Owner / Business Admin) */}
            {(detail.role === 'owner' ||
              detail.role === 'business_admin' ||
              (detail.businesses && detail.businesses.length > 0)) && (
              <section className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-900">
                    Associated Stores / Businesses
                  </h2>
                  <span className="text-xs font-medium text-gray-500 tabular-nums">
                    {detail.businesses?.length ?? 0} {detail.businesses?.length === 1 ? 'store' : 'stores'}
                  </span>
                </div>
                {detail.businesses && detail.businesses.length > 0 ? (
                  <div className="divide-y divide-gray-100">
                    {detail.businesses.map((biz, idx) => {
                      const active = biz.isActive ?? biz.is_active ?? true;
                      const bizKey =
                        biz.id ||
                        biz.businessId ||
                        biz.business_id ||
                        `${biz.name}-${idx}`;
                      return (
                        <div
                          key={bizKey}
                          className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center shrink-0">
                              <Store className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-gray-900 truncate">
                                {biz.name}
                              </div>
                              <div className="text-xs text-gray-500 truncate">
                                {biz.category || 'Business'}
                                {biz.city ? ` • ${biz.city}` : ''}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${
                              active
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                active ? 'bg-emerald-500' : 'bg-gray-400'
                              }`}
                            />
                            {active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="px-5 py-4 text-sm text-gray-400">
                    No associated stores yet.
                  </p>
                )}
              </section>
            )}

            {/* Audit Trail (Supervisor / Managerial / C-Level only) */}
            {!readOnly && (
              <section className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-900">
                    Audit Trail History
                  </h2>
                  <span className="text-xs font-medium text-gray-500 tabular-nums">
                    {auditLogs.length} {auditLogs.length === 1 ? 'record' : 'records'}
                  </span>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-gray-400">
                    No audit records for this account yet.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {auditLogs.map((log, idx) => (
                      <div key={log.id || idx} className="px-5 py-3.5 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-gray-900">
                            {log.action ||
                              `${log.previousStatus || '?'} → ${log.newStatus || '?'}`}
                          </span>
                          <span className="text-gray-400">
                            {formatDate(log.createdAt || log.created_at)}
                          </span>
                        </div>
                        <div className="text-gray-600 leading-relaxed">
                          <span className="font-medium text-gray-800">
                            {log.reasonCategory || log.reason_category || 'OTHER'}:
                          </span>{' '}
                          {log.reasonDetail || log.reason_detail || '-'}
                        </div>
                        {(log.actorName || log.actorId || log.actor_id) && (
                          <div className="text-[11px] text-gray-400">
                            By: {log.actorName || log.actorId || log.actor_id}
                            {log.ipAddress || log.ip_address
                              ? ` • IP ${log.ipAddress || log.ip_address}`
                              : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right Column: Moderation Action Panel */}
          <div className="space-y-4">
            <section className="bg-white border border-gray-200 rounded-xl">
              <div className="px-5 py-3.5 border-b border-gray-100">
                <h2 className="text-sm font-semibold text-gray-900">Moderation Actions</h2>
              </div>

              <div className="p-5 space-y-4">
                {/* Poin Suspend & Cooldown Info */}
                <div className="rounded-lg border border-gray-200/80 bg-gray-50/70 p-3.5 text-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-700">Suspend Points</span>
                    <span className="font-semibold text-gray-900 tabular-nums">
                      {Math.min(suspendPoints, 2)} / 2{' '}
                      <span className="text-[11px] font-normal text-gray-500">
                        (3rd = Auto Ban)
                      </span>
                    </span>
                  </div>

                  {/* 2-step visual progress bar */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {[1, 2].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-colors ${
                          suspendPoints >= 3 || detail.status === 'banned'
                            ? 'bg-rose-500'
                            : suspendPoints >= step
                              ? step === 2
                                ? 'bg-orange-500'
                                : 'bg-amber-500'
                              : 'bg-gray-200'
                        }`}
                      />
                    ))}
                  </div>

                  {detail.suspendedUntil && (
                    <div className="flex items-center justify-between text-amber-700 pt-0.5">
                      <span>Suspended until</span>
                      <span className="font-semibold">{formatDate(detail.suspendedUntil)}</span>
                    </div>
                  )}
                  {detail.cooldownResetAt && (
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Point Reset (6-Mo Cooldown)</span>
                      <span className="font-semibold">{formatDate(detail.cooldownResetAt)}</span>
                    </div>
                  )}
                  <p className="text-[11px] text-gray-500 leading-relaxed">
                    1st: 7 days • 2nd: 14 days • 3rd: Auto Ban
                  </p>
                </div>

                {readOnly ? (
                  <p className="text-sm text-gray-500 leading-relaxed">
                    Read-only mode. Account status changes can only be performed by Admin, Supervisor, or C-Level.
                  </p>
                ) : (
                  <form onSubmit={handleStatusChange} className="space-y-4">
                    <CleanDropdown
                      label="Change Status To"
                      value={targetStatus}
                      options={statusOptions}
                      onChange={setTargetStatus}
                    />

                    {detail.status === 'suspended' && (
                      <p className="-mt-2 text-[11px] text-amber-700">
                        Account is currently suspended. The suspend option is locked until the suspension ends or is lifted.
                      </p>
                    )}

                    <CleanDropdown
                      label="Reason Category"
                      value={reasonCategory}
                      options={REASON_OPTIONS}
                      onChange={setReasonCategory}
                    />

                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1.5">
                        Reason Details <span className="text-gray-400">(minimum 5 characters)</span>
                      </label>
                      <textarea
                        rows={3}
                        required
                        minLength={5}
                        value={reasonDetail}
                        onChange={(e) => setReasonDetail(e.target.value)}
                        placeholder="Explain the reason for this moderation action..."
                        className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm bg-white text-gray-900 placeholder:text-gray-400 focus:border-[#00A896] focus:ring-2 focus:ring-[#00A896]/15 outline-none transition-all resize-none"
                      />
                    </div>

                    {targetStatus === 'banned' && (
                      <label className="flex items-start gap-2.5 text-xs text-gray-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={blockIdentity}
                          onChange={(e) => setBlockIdentity(e.target.checked)}
                          className="mt-0.5 rounded border-gray-300 text-[#00A896] focus:ring-[#00A896]"
                        />
                        <span>
                          Add email &amp; phone number to blocklist for role{' '}
                          <strong className="font-semibold text-gray-900">{detail.role}</strong>
                        </span>
                      </label>
                    )}

                    {detail.role === 'owner' && targetStatus !== 'active' && (
                      <div className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/80 rounded-lg p-3 leading-relaxed">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          Changing an <strong>owner</strong> status to{' '}
                          <strong>{targetStatus}</strong> will automatically deactivate all of their stores
                          and revoke active sessions.
                        </span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={
                        submitting ||
                        (targetStatus === 'suspended' && detail.status === 'suspended')
                      }
                      className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer ${
                        targetStatus === 'banned'
                          ? 'bg-red-600 hover:bg-red-700'
                          : targetStatus === 'suspended'
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-[#00A896] hover:bg-[#008f80]'
                      }`}
                    >
                      {submitting ? 'Processing...' : `Apply Status: ${targetStatus}`}
                    </button>
                  </form>
                )}
              </div>
            </section>

            {/* Internal Notes & Tagging (Staff Only) */}
            {!readOnly && (
              <InternalNotesPanel entityType="APP_ACCOUNT" entityId={accountId} compact />
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
