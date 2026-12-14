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
import { getOpsSocket } from '@/lib/socket';

const STATUS_OPTIONS: { value: ContactStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'NEW', label: 'New' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'REPLIED', label: 'Replied' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const CATEGORY_OPTIONS = [
  'ALL',
  'Pertanyaan Umum',
  'Kemitraan Merchant',
  'Kendala Akun & Aplikasi',
  'Laporan Konten / Toko',
  'Saran & Masukan',
];

const STATUS_BADGE: Record<string, { label: string; dotClass: string }> = {
  NEW: { label: 'New', dotClass: 'bg-blue-500' },
  IN_PROGRESS: { label: 'In Progress', dotClass: 'bg-amber-500' },
  REPLIED: { label: 'Replied', dotClass: 'bg-emerald-500' },
  ARCHIVED: { label: 'Archived', dotClass: 'bg-gray-400' },
};

function formatDate(v?: string | null) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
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
    new: 0,
    inProgress: 0,
    replied: 0,
  });
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Selected message detail modal
  const [selected, setSelected] = useState<ContactInboxItem | null>(null);
  const [nextStatus, setNextStatus] = useState<ContactStatus>('REPLIED');
  const [internalNote, setInternalNote] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [replySubject, setReplySubject] = useState('');
  const [saving, setSaving] = useState(false);
  const [replying, setReplying] = useState(false);
  const [syncingInbox, setSyncingInbox] = useState(false);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pesan Contact Us');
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
    return () => {
      socket.off('contact:updated', onUpdated);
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
    setNextStatus((item.status as ContactStatus) || 'IN_PROGRESS');
    setInternalNote(item.internalNote || '');
    setReplyMessage('');
    setReplySubject('');
    setModalFeedback('');
  };

  const handleReplyEmail = async () => {
    if (!selected || replying) return;
    if (replyMessage.trim().length < 5) {
      setError('Isi balasan email minimal 5 karakter.');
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
          ? `Balasan berhasil dikirim via email ke ${selected.email} (status: REPLIED).`
          : 'Balasan berhasil disimpan dan status diperbarui menjadi REPLIED.'
      );
      const updatedFromRes = res?.data;
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              status: 'REPLIED',
              replies: Array.isArray(updatedFromRes?.replies) ? updatedFromRes.replies : prev.replies,
            }
          : prev
      );
      setNextStatus('REPLIED');
      await loadContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim balasan email');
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
        setModalFeedback(`${imported} balasan email baru berhasil disinkronkan.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyinkronkan email masuk');
    } finally {
      setSyncingInbox(false);
    }
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    setError('');
    try {
      await contactAdminApi.updateContactStatus(selected.referenceId || selected.id, {
        status: nextStatus,
        internalNote: internalNote.trim() || undefined,
      });
      setSelected(null);
      await loadContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status pesan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className={ADMIN_TABLE_CLASSES.page}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Pesan Website</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Kelola pertanyaan, kemitraan, dan balasan email 2 arah dari formulir website ToenToen.
          </p>
        </div>
        <button
          type="button"
          disabled={syncingInbox}
          onClick={handleSyncEmailInbox}
          className="self-start sm:self-auto px-3.5 py-2 rounded-lg text-xs font-semibold border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {syncingInbox ? 'Menyinkronkan Email...' : 'Sinkronkan Balasan Email'}
        </button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Total Pesan</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">New</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.new}</p>
        </div>
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">In Progress</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.inProgress}</p>
        </div>
        <div className="border border-gray-200/90 rounded-xl p-4 bg-white shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Replied</span>
          <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.replied}</p>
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
          options={CATEGORY_OPTIONS.map((c) => ({
            value: c,
            label: c === 'ALL' ? 'Semua Kategori' : c,
          }))}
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
            placeholder="Cari nama, email, subjek, atau referensi (CS-...)..."
            className={ADMIN_TABLE_CLASSES.searchInput}
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
              title="Hapus pencarian"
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
              <th className="px-4 py-3">Pengirim</th>
              <th className="px-4 py-3">Subjek &amp; Kategori</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Masuk</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE_CLASSES.tbody}>
            {loading ? (
              <KycTableRowSkeleton count={Math.min(limit, 8)} />
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-gray-400">
                  Belum ada pesan website yang sesuai filter.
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
                        Lihat detail
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </AdminTableContainer>

      {/* Detail & Update Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-gray-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">{selected.subject}</h2>
                <p className="text-xs text-gray-500 font-mono">
                  {selected.referenceId} • {selected.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveStatus} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {modalFeedback && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                  {modalFeedback}
                </div>
              )}

              <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 text-xs space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Pengirim:</span>
                  <span className="font-semibold text-gray-900">
                    {selected.name} ({selected.email})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Tanggal:</span>
                  <span className="text-gray-700">{formatDate(selected.createdAt)}</span>
                </div>
                <div className="pt-2 border-t border-gray-200">
                  <span className="text-gray-500 block mb-1">Pesan Awal:</span>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                    {selected.message}
                  </p>
                </div>
              </div>

              {/* 2-Way Email Thread History */}
              {selected.replies && selected.replies.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-bold text-gray-700 block">
                    Riwayat Balasan Email ({selected.replies.length})
                  </span>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {selected.replies.map((rep) => {
                      const isOutgoing = rep.direction === 'OUTGOING';
                      return (
                        <div
                          key={rep.id}
                          className={`rounded-xl border p-3 text-xs space-y-1 ${
                            isOutgoing
                              ? 'bg-teal-50/70 border-teal-200 ml-4'
                              : 'bg-white border-gray-200 mr-4'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`font-bold ${isOutgoing ? 'text-teal-900' : 'text-gray-900'}`}>
                              {rep.senderName}{' '}
                              <span className="font-normal text-[10px] text-gray-500">
                                ({isOutgoing ? 'Admin' : 'Balasan Email Pengirim'})
                              </span>
                            </span>
                            <span className="text-[10px] text-gray-400 shrink-0">
                              {formatDate(rep.createdAt)}
                            </span>
                          </div>
                          <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{rep.body}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Direct Email Reply */}
              <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-900">
                    Balas Email Langsung ke {selected.email}
                  </span>
                  <a
                    href={`mailto:${selected.email}?subject=${encodeURIComponent(
                      `Re: [${selected.referenceId}] ${selected.subject}`
                    )}`}
                    className="text-[11px] font-semibold text-teal-700 hover:underline"
                  >
                    Buka di Mail Client &rarr;
                  </a>
                </div>
                <input
                  type="text"
                  value={replySubject}
                  onChange={(e) => setReplySubject(e.target.value)}
                  placeholder={`Subjek (opsional, default: Re: [${selected.referenceId}] ${selected.subject})`}
                  className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white"
                />
                <textarea
                  rows={3}
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Tulis balasan email resmi (minimal 5 karakter)..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={replying || replyMessage.trim().length < 5}
                    onClick={handleReplyEmail}
                    className="bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    {replying ? 'Mengirim Email...' : 'Kirim Balasan Email'}
                  </button>
                </div>
              </div>

              <CustomSelect<ContactStatus>
                label="Status Penanganan"
                value={nextStatus}
                onChange={setNextStatus}
                options={[
                  { value: 'NEW', label: 'New', dotClass: 'bg-blue-500' },
                  { value: 'IN_PROGRESS', label: 'In Progress', dotClass: 'bg-amber-500' },
                  { value: 'REPLIED', label: 'Replied', dotClass: 'bg-emerald-500' },
                  { value: 'ARCHIVED', label: 'Archived', dotClass: 'bg-gray-400' },
                ]}
              />

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Catatan Internal
                </label>
                <textarea
                  rows={3}
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Contoh: Sudah dibalas via email resmi support@toentoen.com"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="border border-gray-300 px-4 py-2 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#00A896] hover:bg-[#008f80] text-white px-5 py-2 rounded-lg text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
