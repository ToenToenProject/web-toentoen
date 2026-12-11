"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Clock, RefreshCw, Search, ShieldAlert, Store, Users, X, XCircle } from 'lucide-react';
import { bansApi, type BanEntityType, type BannedEntryDto } from '@/constants/api/admin/bans';
import { usePermission } from '@/hooks/usePermission';
import {
  ADMIN_TABLE_CLASSES,
  AdminPagination,
  AdminTableContainer,
} from '@/components/admin/ui/AdminTable';
import { KycTableRowSkeleton } from '@/components/ui/Skeleton';

function formatDate(v?: string | null) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

const BAN_SOURCE_META: Record<string, { label: string; className: string }> = {
  AUTO_SUSPEND_4: {
    label: 'Auto-Ban (Suspend ke-4)',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  MANUAL_C_LEVEL: {
    label: 'Ban Manual C-Level',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  OWNER_BAN_CASCADE: {
    label: 'Owner Di-ban',
    className: 'bg-purple-50 text-purple-700 border-purple-200',
  },
};

export function BannedManager() {
  const { isCLevel } = usePermission();
  const isCLevelUser = isCLevel();
  const [entityType, setEntityType] = useState<BanEntityType>('ACCOUNT');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [items, setItems] = useState<BannedEntryDto[]>([]);
  const [counts, setCounts] = useState({ accounts: 0, merchants: 0, pendingUnbanRequests: 0 });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state for Request Unban / Direct Unban / Reject Unban
  const [modalAction, setModalAction] = useState<
    | { mode: 'request'; item: BannedEntryDto }
    | { mode: 'unban'; item: BannedEntryDto }
    | { mode: 'reject'; item: BannedEntryDto }
    | null
  >(null);
  const [modalNote, setModalNote] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadBanned = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bansApi.list({
        entityType,
        search: search || undefined,
        page,
        limit,
      });
      setItems(res.items || []);
      setCounts(res.counts || { accounts: 0, merchants: 0, pendingUnbanRequests: 0 });
      setTotal(res.pagination?.total ?? 0);
      setTotalPages(res.pagination?.totalPages ?? 1);
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat daftar ban');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, search, page, limit]);

  useEffect(() => {
    loadBanned();
  }, [loadBanned]);

  const handleConfirmModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalAction || submitting) return;

    const trimmed = modalNote.trim();
    if ((modalAction.mode === 'request' || modalAction.mode === 'reject') && !trimmed) {
      setModalError(
        modalAction.mode === 'request'
          ? 'Alasan permohonan pencabutan ban wajib diisi.'
          : 'Alasan penolakan permohonan wajib diisi.'
      );
      return;
    }

    setSubmitting(true);
    setModalError(null);
    try {
      if (modalAction.mode === 'request') {
        await bansApi.requestUnban(modalAction.item.id, trimmed);
      } else if (modalAction.mode === 'unban') {
        await bansApi.unban(modalAction.item.id, trimmed || undefined);
      } else if (modalAction.mode === 'reject' && modalAction.item.pendingUnbanRequest) {
        await bansApi.rejectRequest(modalAction.item.pendingUnbanRequest.id, trimmed);
      }
      setModalAction(null);
      setModalNote('');
      await loadBanned();
    } catch (err: any) {
      setModalError(err?.message || 'Gagal memproses permintaan');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
        <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Masa Tunggu 30 Hari Sebelum Penghapusan Otomatis</p>
          <p className="text-amber-800/90 mt-0.5">
            Akun atau merchant yang di-ban akan otomatis terhapus setelah 30 hari. Dalam masa tunggu ini, Admin/SPV dapat mengajukan permohonan pencabutan ban ke C-Level, atau C-Level dapat langsung mencabut status ban (poin suspend akun kembali ke 0).
          </p>
        </div>
      </div>

      {/* Tabs + Search Bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setEntityType('ACCOUNT');
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              entityType === 'ACCOUNT'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Akun Di-ban</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                entityType === 'ACCOUNT' ? 'bg-rose-100 text-rose-700' : 'bg-gray-200 text-gray-600'
              }`}
            >
              {counts.accounts}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEntityType('MERCHANT');
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              entityType === 'MERCHANT'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Merchant Di-ban</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                entityType === 'MERCHANT' ? 'bg-rose-100 text-rose-700' : 'bg-gray-200 text-gray-600'
              }`}
            >
              {counts.merchants}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearch(searchInput.trim());
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={entityType === 'ACCOUNT' ? 'Cari nama, email, ID akun...' : 'Cari nama toko, handle, ID...'}
                className="w-56 sm:w-64 pl-8 pr-7 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-teal-500"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Cari
            </button>
          </form>

          <button
            type="button"
            onClick={loadBanned}
            className="p-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 cursor-pointer"
            title="Muat ulang"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Banned Table */}
      <AdminTableContainer
        footer={
          <AdminPagination
            page={page}
            limit={limit}
            total={total}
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
              <th className="px-4 py-3 text-left">
                {entityType === 'ACCOUNT' ? 'Akun' : 'Merchant'}
              </th>
              <th className="px-4 py-3 text-left">Sumber &amp; Alasan Ban</th>
              <th className="px-4 py-3 text-left">Masa Tunggu (30 Hari)</th>
              <th className="px-4 py-3 text-left">Permohonan Unban</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE_CLASSES.tbody}>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => <KycTableRowSkeleton key={i} />)
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-xs text-gray-400">
                  Tidak ada {entityType === 'ACCOUNT' ? 'akun' : 'merchant'} yang sedang dalam masa ban.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const src = BAN_SOURCE_META[item.banSource] || {
                  label: item.banSource,
                  className: 'bg-gray-100 text-gray-700 border-gray-200',
                };
                return (
                  <tr key={item.id} className={ADMIN_TABLE_CLASSES.tr}>
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                          <Ban className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 text-xs truncate max-w-[220px]">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate max-w-[220px]">
                            {item.subtitle || item.entityId}
                          </p>
                          <p className="text-[10px] font-mono text-gray-400 mt-0.5">{item.entityId}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 max-w-[280px]">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border mb-1 ${src.className}`}
                      >
                        {src.label}
                      </span>
                      <p className="text-xs text-gray-800 line-clamp-2">{item.banReason}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        Oleh: {item.bannedByName} • {formatDate(item.bannedAt)}
                      </p>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          item.daysRemaining <= 5
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        Sisa {item.daysRemaining} hari
                      </span>
                      <p className="text-[10px] text-gray-400 mt-1">
                        Hapus otomatis: {formatDate(item.scheduledDeleteAt)}
                      </p>
                    </td>

                    <td className="px-4 py-3 max-w-[260px]">
                      {item.pendingUnbanRequest ? (
                        <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-2 text-[11px] space-y-0.5">
                          <p className="font-bold text-blue-800">Menunggu Persetujuan C-Level</p>
                          <p className="text-blue-900 line-clamp-2">{item.pendingUnbanRequest.reason}</p>
                          <p className="text-[10px] text-blue-700/80">
                            Diajukan oleh {item.pendingUnbanRequest.requestedByName} ({formatDate(item.pendingUnbanRequest.createdAt)})
                          </p>
                        </div>
                      ) : item.latestUnbanRequest?.status === 'REJECTED' ? (
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-2 text-[11px] space-y-0.5">
                          <p className="font-semibold text-rose-600">Permohonan Sebelumnya Ditolak</p>
                          {item.latestUnbanRequest.reviewNote && (
                            <p className="text-gray-600 line-clamp-2">{item.latestUnbanRequest.reviewNote}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-gray-400">Belum ada permohonan</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {isCLevelUser ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setModalAction({ mode: 'unban', item });
                                setModalNote('');
                                setModalError(null);
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {item.pendingUnbanRequest ? 'Setujui Unban' : 'Cabut Ban'}
                            </button>
                            {item.pendingUnbanRequest && (
                              <button
                                type="button"
                                onClick={() => {
                                  setModalAction({ mode: 'reject', item });
                                  setModalNote('');
                                  setModalError(null);
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Tolak
                              </button>
                            )}
                          </>
                        ) : item.pendingUnbanRequest ? (
                          <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                            Menunggu C-Level
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setModalAction({ mode: 'request', item });
                              setModalNote('');
                              setModalError(null);
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00A896] hover:bg-[#008f80] text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Ajukan Unban
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </AdminTableContainer>

      {/* Action Modal */}
      {modalAction && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !submitting && setModalAction(null)}
        >
          <form
            onSubmit={handleConfirmModal}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  {modalAction.mode === 'request'
                    ? 'Ajukan Penghapusan Status Ban'
                    : modalAction.mode === 'unban'
                      ? modalAction.item.pendingUnbanRequest
                        ? 'Setujui Permohonan & Cabut Ban'
                        : 'Cabut Status Ban Langsung'
                      : 'Tolak Permohonan Unban'}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {modalAction.item.title} ({modalAction.item.entityId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAction(null)}
                className="text-gray-400 hover:text-gray-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalAction.mode === 'unban' && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-800">
                Status ban akan dicabut dan kembali <strong>Active</strong>.{' '}
                {modalAction.item.entityType === 'ACCOUNT'
                  ? 'Poin suspend akun akan otomatis direset menjadi 0 (dan merchant yang ikut ter-ban karena owner juga dipulihkan).'
                  : 'Merchant akan kembali aktif.'}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {modalAction.mode === 'request'
                  ? 'Alasan Permohonan ke C-Level'
                  : modalAction.mode === 'reject'
                    ? 'Alasan Penolakan'
                    : 'Catatan Pencabutan Ban (Opsional)'}{' '}
                {(modalAction.mode === 'request' || modalAction.mode === 'reject') && (
                  <span className="text-rose-500">*</span>
                )}
              </label>
              <textarea
                value={modalNote}
                onChange={(e) => {
                  setModalNote(e.target.value);
                  if (modalError && e.target.value.trim()) setModalError(null);
                }}
                rows={3}
                placeholder={
                  modalAction.mode === 'request'
                    ? 'Jelaskan mengapa status ban layak dicabut...'
                    : modalAction.mode === 'reject'
                      ? 'Jelaskan alasan penolakan permohonan...'
                      : 'Tulis catatan pencabutan ban (opsional)...'
                }
                className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none ${
                  modalError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-gray-200 focus:border-teal-500'
                }`}
              />
              {modalError && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">{modalError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalAction(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50 cursor-pointer ${
                  modalAction.mode === 'reject'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : modalAction.mode === 'unban'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-[#00A896] hover:bg-[#008f80]'
                }`}
              >
                {submitting
                  ? 'Memproses...'
                  : modalAction.mode === 'request'
                    ? 'Kirim ke C-Level'
                    : modalAction.mode === 'unban'
                      ? 'Ya, Cabut Ban'
                      : 'Tolak Permohonan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
