"use client";

import React, { useCallback, useEffect, useState } from 'react';
import {
  contactAdminApi,
  type ContactInboxItem,
  type ContactInboxStats,
  type ContactStatus,
} from '@/constants/api/admin/contact';
import {
  ADMIN_TABLE_CLASSES,
  AdminPagination,
  AdminTableContainer,
} from '@/components/admin/ui/AdminTable';
import { KycTableRowSkeleton } from '@/components/ui/Skeleton';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { CaseAssignmentBar } from '@/components/admin/common/CaseAssignmentBar';
import { ConfirmSolveModal } from '@/components/admin/common/ConfirmSolveModal';
import { getOpsSocket } from '@/lib/socket';
import { Send } from 'lucide-react';

const STATUS_OPTIONS: { value: ContactStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'SOLVED', label: 'Solved' },
];

const CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'Pertanyaan Umum', label: 'General Inquiries' },
  { value: 'Kemitraan Merchant', label: 'Merchant Partnership' },
  { value: 'Kendala Akun & Aplikasi', label: 'Account & App Issues' },
  { value: 'Laporan Konten / Toko', label: 'Content / Store Reports' },
  { value: 'Saran & Masukan', label: 'Feedback & Suggestions' },
];

const STATUS_BADGE: Record<string, { label: string; dotClass: string }> = {
  PENDING: { label: 'Pending', dotClass: 'bg-rose-500' },
  NEW: { label: 'Pending', dotClass: 'bg-rose-500' },
  IN_PROGRESS: { label: 'In Progress', dotClass: 'bg-amber-500' },
  SOLVED: { label: 'Solved', dotClass: 'bg-emerald-500' },
  REPLIED: { label: 'Solved', dotClass: 'bg-emerald-500' },
  ARCHIVED: { label: 'Solved', dotClass: 'bg-emerald-500' },
};

function normalizeContactStatus(raw?: string): 'PENDING' | 'IN_PROGRESS' | 'SOLVED' {
  const s = String(raw || '').toUpperCase();
  if (s === 'IN_PROGRESS') return 'IN_PROGRESS';
  if (s === 'SOLVED' || s === 'REPLIED' || s === 'ARCHIVED') return 'SOLVED';
  return 'PENDING';
}

function formatDate(v?: string | null) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

export function ContactInboxManager() {
  const [status, setStatus] = useState<ContactStatus | 'ALL'>('ALL');
  const [category, setCategory] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [items, setItems] = useState<ContactInboxItem[]>([]);
  const [stats, setStats] = useState<ContactInboxStats>({
    total: 0,
    pending: 0,
    new: 0,
    inProgress: 0,
    solved: 0,
    replied: 0,
  });
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Selected message detail modal
  const [selected, setSelected] = useState<ContactInboxItem | null>(null);
  const [nextStatus, setNextStatus] = useState<ContactStatus>('IN_PROGRESS');
  const [internalNote, setInternalNote] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [replySubject, setReplySubject] = useState('');
  const [showSubjectInput, setShowSubjectInput] = useState(false);
  const [saving, setSaving] = useState(false);
  const [replying, setReplying] = useState(false);
  const [syncingInbox, setSyncingInbox] = useState(false);
  const [confirmSolveOpen, setConfirmSolveOpen] = useState(false);
  const [modalFeedback, setModalFeedback] = useState('');

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contactAdminApi.getContacts({
        status,
        category,
        search,
        page,
        limit,
      });
      setItems(res.items);
      setStats(res.stats);
      setTotalItems(res.totalItems);
      setTotalPages(res.totalPages);
      setSelected((prev) => {
        if (!prev) return null;
        const fresh = res.items.find((x) => x.id === prev.id || x.referenceId === prev.referenceId);
        if (fresh) {
          setNextStatus(normalizeContactStatus(fresh.status));
          return { ...prev, ...fresh };
        }
        return prev;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Contact Us messages');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [status, category, search, page, limit]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  useEffect(() => {
    const socket = getOpsSocket();
    if (!socket.connected) socket.connect();
    const onUpdated = () => {
      loadContacts();
    };
    socket.on('contact:updated', onUpdated);
    socket.on('contact:new_message', onUpdated);
    socket.on('case:assignment_changed', onUpdated);
    return () => {
      socket.off('contact:updated', onUpdated);
      socket.off('contact:new_message', onUpdated);
      socket.off('case:assignment_changed', onUpdated);
    };
  }, [loadContacts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(searchInput);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const openDetail = (item: ContactInboxItem) => {
    setSelected(item);
    setNextStatus(normalizeContactStatus(item.status));
    setInternalNote(item.internalNote || '');
    setReplyMessage('');
    setReplySubject('');
    setModalFeedback('');
  };

  const handleReplyEmail = async () => {
    if (!selected || replying) return;
    if (replyMessage.trim().length < 5) {
      setError('Email reply must be at least 5 characters.');
      return;
    }
    setReplying(true);
    setError('');
    setModalFeedback('');
    try {
      const res = await contactAdminApi.replyToContact(
        selected.referenceId || selected.id,
        {
          message: replyMessage.trim(),
          ...(replySubject.trim() ? { subject: replySubject.trim() } : {}),
        }
      );
      setReplyMessage('');
      setReplySubject('');
      setModalFeedback(
        res?.data?.emailDelivered
          ? `Reply sent via email to ${selected.email}.`
          : 'Reply saved.'
      );
      const updatedFromRes = res?.data;
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              status: 'IN_PROGRESS',
              replies: Array.isArray(updatedFromRes?.replies) ? updatedFromRes.replies : prev.replies,
            }
          : prev
      );
      setNextStatus('IN_PROGRESS');
      await loadContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email reply');
    } finally {
      setReplying(false);
    }
  };

  const handleSyncEmailInbox = async () => {
    if (syncingInbox) return;
    setSyncingInbox(true);
    setError('');
    try {
      const res = await contactAdminApi.syncInbox();
      const imported = Number(res?.data?.imported ?? 0);
      await loadContacts();
      if (imported > 0) {
        setModalFeedback(`${imported} new email replies synced.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync incoming emails');
    } finally {
      setSyncingInbox(false);
    }
  };

  const executeSaveStatus = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setError('');
    try {
      await contactAdminApi.updateContactStatus(selected.referenceId || selected.id, {
        status: nextStatus,
        internalNote: internalNote.trim() || undefined,
      });
      setConfirmSolveOpen(false);
      setSelected(null);
      await loadContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update message status');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;
    const currentStatus = normalizeContactStatus(selected.status);
    if (nextStatus === 'SOLVED' && currentStatus !== 'SOLVED') {
      setConfirmSolveOpen(true);
      return;
    }
    await executeSaveStatus();
  };

  return (
    <main className={ADMIN_TABLE_CLASSES.page}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Website Messages</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Manage inquiries, partnerships, and two-way email replies from the ToenToen website form.
          </p>
        </div>
        <button
          type="button"
          disabled={syncingInbox}
          onClick={handleSyncEmailInbox}
          className="self-start sm:self-auto px-3.5 py-2 rounded-lg text-xs font-semibold border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {syncingInbox ? 'Syncing Emails...' : 'Sync Email Replies'}
        </button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Total Messages</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Pending</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.pending}</p>
        </div>
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">In Progress</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.inProgress}</p>
        </div>
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Solved</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.solved}</p>
        </div>
      </div>

      {/* Filters */}
      <div className={ADMIN_TABLE_CLASSES.filterBar}>
        <CustomSelect<ContactStatus | 'ALL'>
          size="sm"
          className="min-w-[155px]"
          value={status}
          onChange={(val) => {
            setStatus(val);
            setPage(1);
          }}
          options={STATUS_OPTIONS}
        />

        <CustomSelect
          size="sm"
          className="min-w-[165px]"
          value={category}
          onChange={(val) => {
            setCategory(val);
            setPage(1);
          }}
          options={CATEGORY_OPTIONS}
        />

        <div className="relative flex-1 min-w-[240px]">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </span>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, email, subject, or reference (CS-...)..."
            className={ADMIN_TABLE_CLASSES.searchInput}
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
              title="Clear search"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={loadContacts}
          className={ADMIN_TABLE_CLASSES.refreshBtn}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-3">
          {error}
        </div>
      )}

      {/* Table */}
      <AdminTableContainer
        footer={
          <AdminPagination
            page={page}
            limit={limit}
            total={totalItems}
            totalPages={totalPages}
            itemCount={items.length}
            loading={loading}
            onPageChange={setPage}
            onLimitChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
          />
        }
      >
        <table className={ADMIN_TABLE_CLASSES.table}>
          <thead className={ADMIN_TABLE_CLASSES.thead}>
            <tr>
              <th className="px-4 py-3">Sender</th>
              <th className="px-4 py-3">Subject &amp; Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Received</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE_CLASSES.tbody}>
            {loading ? (
              <KycTableRowSkeleton count={Math.min(limit, 8)} />
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-gray-400">
                  No website messages match the selected filters.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const badge = STATUS_BADGE[item.status] || {
                  label: item.status,
                  dotClass: 'bg-gray-400',
                };
                return (
                  <tr key={item.id || item.referenceId} className={ADMIN_TABLE_CLASSES.tr}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900">{item.name}</div>
                      <div className="text-xs text-gray-500">{item.email}</div>
                      <div className="text-[11px] font-mono text-gray-400">{item.referenceId}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900 line-clamp-1">{item.subject}</div>
                      <div className="text-xs text-gray-500">{item.category}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${badge.dotClass}`} />
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap tabular-nums">{formatDate(item.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className={ADMIN_TABLE_CLASSES.actionBtn}
                      >
                        View details
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </AdminTableContainer>

      {/* 2-Column Fixed-Size Detail & Email Thread Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-5xl h-[84vh] max-h-[760px] rounded-2xl bg-white border border-gray-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-gray-200/80 flex items-start justify-between gap-3 shrink-0 bg-white">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 bg-teal-50/90 border border-teal-200/90 border-l-4 border-l-[#00A896] rounded-lg px-2.5 py-1 max-w-full">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 shrink-0">
                      Subject
                    </span>
                    <h2 className="text-sm font-bold text-gray-900 truncate">{selected.subject}</h2>
                  </div>
                  {(() => {
                    const badge = STATUS_BADGE[selected.status] || {
                      label: selected.status,
                      dotClass: 'bg-gray-400',
                    };
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700 border border-gray-200 shrink-0">
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`} />
                        {badge.label}
                      </span>
                    );
                  })()}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                  <span className="font-mono text-[10px] bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                    {selected.referenceId}
                  </span>
                  <span>•</span>
                  <span className="font-medium text-gray-600">{selected.category}</span>
                  <span>•</span>
                  <span>{selected.email}</span>
                  <span>•</span>
                  <span>{formatDate(selected.createdAt)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                title="Close"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {modalFeedback && (
              <div className="px-4 py-2 border-b border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-800 flex items-center justify-between gap-2 shrink-0">
                <span>{modalFeedback}</span>
                <button
                  type="button"
                  onClick={() => setModalFeedback('')}
                  className="text-emerald-700 hover:text-emerald-900 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* 2-Column Body */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              {/* LEFT COLUMN: Compact Chat Thread + Reply Composer */}
              <div className="lg:col-span-7 flex flex-col min-h-0 bg-[#F4F6F8] border-b lg:border-b-0 lg:border-r border-gray-200">
                {/* Chat Messages Scroll Area */}
                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
                  {/* Initial Website Message (Incoming Bubble) */}
                  <div className="flex flex-col items-start">
                    <div className="flex items-center gap-1.5 px-1 mb-1 text-[10px] text-gray-500">
                      <span className="font-semibold text-gray-700">{selected.name}</span>
                      <span>•</span>
                      <span>{formatDate(selected.createdAt)}</span>
                    </div>
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white border border-gray-200/80 px-3.5 py-2.5 shadow-2xs">
                      <p className="text-[13px] text-gray-800 whitespace-pre-wrap leading-relaxed break-words">
                        {selected.message}
                      </p>
                    </div>
                  </div>

                  {/* Email Replies Thread as Chat Bubbles */}
                  {selected.replies &&
                    selected.replies.map((rep) => {
                      const isOutgoing = rep.direction === 'OUTGOING';
                      return (
                        <div
                          key={rep.id}
                          className={`flex flex-col ${isOutgoing ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-1.5 px-1 mb-1 text-[10px] text-gray-500">
                            <span className="font-semibold text-gray-700">
                              {isOutgoing ? `${rep.senderName} (Admin)` : rep.senderName}
                            </span>
                            <span>•</span>
                            <span>{formatDate(rep.createdAt)}</span>
                          </div>
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-2xs space-y-1.5 ${
                              isOutgoing
                                ? 'rounded-tr-sm bg-[#00A896] text-white'
                                : 'rounded-tl-sm bg-white border border-gray-200/80 text-gray-800'
                            }`}
                          >
                            {rep.subject && (
                              <p
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                  isOutgoing
                                    ? 'bg-white/15 text-white'
                                    : 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                Subject: {rep.subject}
                              </p>
                            )}
                            <p className="text-[13px] whitespace-pre-wrap leading-relaxed break-words">
                              {rep.body}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Compact Sticky Chat Composer */}
                {(() => {
                  const isSolved = normalizeContactStatus(selected.status) === 'SOLVED';
                  const isClaimed = Boolean(selected.assignment?.owner_user_id);

                  if (isSolved) {
                    return (
                      <div className="px-4 py-3 bg-emerald-50/80 border-t border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        <span>This message is marked as Solved and can no longer receive replies.</span>
                      </div>
                    );
                  }

                  if (!isClaimed) {
                    return (
                      <div className="px-4 py-3 bg-amber-50/80 border-t border-amber-200 text-xs font-medium text-amber-900 flex items-center gap-2 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                        <span>Click &ldquo;Claim Case&rdquo; in the right panel before sending an email reply.</span>
                      </div>
                    );
                  }

                  if (selected.can_reply === false) {
                    return (
                      <div className="px-4 py-2.5 bg-amber-50/70 border-t border-amber-200 text-xs text-amber-800 shrink-0">
                        This message is currently being handled by another admin or has been taken over (read-only).
                      </div>
                    );
                  }

                  return (
                    <div className="px-3.5 py-2.5 bg-white border-t border-gray-200 space-y-2 shrink-0">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-gray-500 truncate">
                          Reply to <span className="font-semibold text-teal-700">{selected.email}</span>
                        </span>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShowSubjectInput((v) => !v)}
                            className="font-medium text-gray-500 hover:text-gray-800 cursor-pointer"
                          >
                            {showSubjectInput ? '− Hide Subject' : '+ Subject'}
                          </button>
                          <a
                            href={`mailto:${selected.email}?subject=${encodeURIComponent(
                              `Re: [${selected.referenceId}] ${selected.subject}`
                            )}`}
                            className="font-semibold text-teal-700 hover:text-teal-900 hover:underline whitespace-nowrap"
                          >
                            Mail Client ↗
                          </a>
                        </div>
                      </div>

                      {showSubjectInput && (
                        <input
                          type="text"
                          value={replySubject}
                          onChange={(e) => setReplySubject(e.target.value)}
                          placeholder={`Optional subject (default: Re: [${selected.referenceId}] ${selected.subject})`}
                          className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-gray-50/70 focus:bg-white focus:outline-none focus:border-[#00A896] transition-colors"
                        />
                      )}

                      <div className="rounded-xl border border-gray-200 bg-gray-50/70 focus-within:bg-white focus-within:border-[#00A896] transition-colors p-2">
                        <textarea
                          rows={2}
                          value={replyMessage}
                          onChange={(e) => setReplyMessage(e.target.value)}
                          placeholder="Write email reply (minimum 5 characters)..."
                          className="w-full bg-transparent text-[13px] text-gray-800 placeholder:text-gray-400 focus:outline-none resize-none"
                        />
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-200/70 mt-1">
                          <span className="text-[10px] text-gray-400">
                            Status stays In Progress until manually changed to Solved
                          </span>
                          <button
                            type="button"
                            disabled={replying || replyMessage.trim().length < 5}
                            onClick={handleReplyEmail}
                            className="inline-flex items-center gap-1.5 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            {replying ? 'Sending...' : 'Send'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* RIGHT COLUMN: Ambil Case + Status Penanganan & Catatan Internal */}
              <form
                onSubmit={handleSaveStatus}
                className="lg:col-span-5 flex flex-col min-h-0 bg-white"
              >
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {/* Ambil Case / Transfer / Take Over Bar */}
                  <CaseAssignmentBar
                    caseType="CONTACT"
                    caseId={selected.referenceId || selected.id}
                    assignment={selected.assignment}
                    pendingTransfer={selected.pending_transfer}
                    isTakenOverReadOnly={selected.is_taken_over_readonly}
                    takenOverBadge={selected.taken_over_badge}
                    canClaim={selected.can_claim}
                    canTransfer={selected.can_transfer}
                    canTakeOver={selected.can_take_over}
                    isSolved={normalizeContactStatus(selected.status) === 'SOLVED'}
                    onUpdated={loadContacts}
                  />

                  {/* Forward-Only Status Dropdown */}
                  {(() => {
                    const cur = normalizeContactStatus(selected.status);
                    if (cur === 'SOLVED') {
                      return (
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Handling Status
                          </label>
                          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span>Solved (Final — cannot be reverted)</span>
                          </div>
                        </div>
                      );
                    }
                    const allowedOptions =
                      cur === 'IN_PROGRESS'
                        ? [
                            { value: 'IN_PROGRESS' as ContactStatus, label: 'In Progress', dotClass: 'bg-amber-500' },
                            { value: 'SOLVED' as ContactStatus, label: 'Solved', dotClass: 'bg-emerald-500' },
                          ]
                        : [
                            { value: 'PENDING' as ContactStatus, label: 'Pending', dotClass: 'bg-rose-500' },
                            { value: 'IN_PROGRESS' as ContactStatus, label: 'In Progress', dotClass: 'bg-amber-500' },
                            { value: 'SOLVED' as ContactStatus, label: 'Solved', dotClass: 'bg-emerald-500' },
                          ];
                    return (
                      <CustomSelect<ContactStatus>
                        label="Handling Status"
                        size="sm"
                        value={nextStatus}
                        onChange={setNextStatus}
                        options={allowedOptions}
                      />
                    );
                  })()}

                  {/* Internal Note */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-0.5">
                      Internal Team Note
                    </label>
                    <p className="text-[11px] text-gray-400 mb-1.5">
                      Visible only to internal team members (not sent to the sender&apos;s email).
                    </p>
                    <textarea
                      rows={4}
                      value={internalNote}
                      onChange={(e) => setInternalNote(e.target.value)}
                      placeholder="Write internal handling notes..."
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs sm:text-sm bg-gray-50/70 focus:bg-white focus:outline-none focus:border-[#00A896] resize-none transition-colors"
                    />
                  </div>
                </div>

                {/* Sticky Footer for Status & Internal Note */}
                <div className="px-4 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="border border-gray-300 bg-white px-3.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    Close
                  </button>
                  {selected.can_reply !== false && (
                    <button
                      type="submit"
                      disabled={saving}
                      className="bg-gray-900 hover:bg-gray-800 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Saving...' : 'Save Status & Note'}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      <ConfirmSolveModal
        open={confirmSolveOpen}
        itemLabel={selected ? `${selected.referenceId} • ${selected.subject}` : undefined}
        loading={saving}
        onCancel={() => setConfirmSolveOpen(false)}
        onConfirm={executeSaveStatus}
      />
    </main>
  );
}
