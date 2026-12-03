"use client";

import React, { useCallback, useEffect, useState } from 'react';
import {
  contactAdminApi,
  type ContactInboxItem,
  type ContactInboxStats,
  type ContactStatus,
} from '@/constants/api/admin/contact';
import { ShowEntriesDropdown } from '@/components/common/ShowEntriesDropdown';
import { KycTableRowSkeleton } from '@/components/ui/Skeleton';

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

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  NEW: { label: 'New', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  IN_PROGRESS: { label: 'In Progress', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  REPLIED: { label: 'Replied', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ARCHIVED: { label: 'Archived', className: 'bg-gray-100 text-gray-600 border-gray-200' },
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
      setSelected((prev) => (prev ? { ...prev, status: 'REPLIED' } : prev));
      setNextStatus('REPLIED');
      await loadContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim balasan email');
    } finally {
      setReplying(false);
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
    <main className="w-full bg-white min-h-screen p-6 space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Contact Us Inbox</h1>
        <p className="text-sm text-gray-500">
          Daftar pesan masuk dari halaman publik Contact Us ToenToen.
        </p>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <span className="text-[11px] font-bold uppercase text-gray-400">Total Pesan</span>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{stats.total}</p>
        </div>
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <span className="text-[11px] font-bold uppercase text-blue-500">New</span>
          <p className="text-2xl font-extrabold text-blue-600 mt-1">{stats.new}</p>
        </div>
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <span className="text-[11px] font-bold uppercase text-amber-500">In Progress</span>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.inProgress}</p>
        </div>
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <span className="text-[11px] font-bold uppercase text-emerald-500">Replied</span>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.replied}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="border border-gray-300 rounded-xl p-4 flex flex-wrap gap-3 items-center">
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ContactStatus | 'ALL');
            setPage(1);
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white"
        >
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c === 'ALL' ? 'Semua Kategori' : c}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[240px]">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama, email, subjek, atau referensi (CS-...)..."
            className="w-full border border-gray-300 rounded-lg px-3.5 py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-teal-500 bg-white"
          />
        </div>

        <button
          type="button"
          onClick={loadContacts}
          className="border border-gray-300 px-4 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="border border-gray-300 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm text-gray-900">
          <thead className="text-xs font-bold text-gray-700 bg-gray-100 uppercase">
            <tr>
              <th className="px-4 py-3">Pengirim</th>
              <th className="px-4 py-3">Subjek &amp; Kategori</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Masuk</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <KycTableRowSkeleton count={Math.min(limit, 8)} />
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Belum ada pesan Contact Us yang sesuai.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const badge = STATUS_BADGE[item.status] || {
                  label: item.status,
                  className: 'bg-gray-100 text-gray-700 border-gray-200',
                };
                return (
                  <tr key={item.id || item.referenceId} className="hover:bg-gray-50">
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
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{formatDate(item.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className="border border-gray-900 rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-gray-50 cursor-pointer"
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
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-gray-600">
        <div className="flex items-center space-x-3">
          <ShowEntriesDropdown
            value={limit}
            onChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
          />
          <span>
            Halaman {page} dari {totalPages} - {totalItems} data
          </span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="border border-gray-300 px-3 py-1.5 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="border border-gray-300 px-3 py-1.5 rounded-lg disabled:opacity-40 cursor-pointer"
          >
            Berikutnya
          </button>
        </div>
      </div>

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
                  <span className="text-gray-500 block mb-1">Isi Pesan:</span>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                    {selected.message}
                  </p>
                </div>
              </div>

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

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Status Penanganan
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ContactStatus)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="NEW">New</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="REPLIED">Replied</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>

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
