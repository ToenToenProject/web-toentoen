"use client";

import React, { useCallback, useEffect, useState } from 'react';
import {
  trashApi,
  type TrashEntityType,
  type TrashItemDto,
} from '@/constants/api/admin/trash';
import {
  ADMIN_TABLE_CLASSES,
  AdminPagination,
  AdminTableContainer,
} from '@/components/admin/ui/AdminTable';
import { KycTableRowSkeleton } from '@/components/ui/Skeleton';

const TYPE_BADGE: Record<string, string> = {
  MERCHANT: 'bg-teal-50 text-teal-700 border-teal-200',
  TICKET: 'bg-blue-50 text-blue-700 border-blue-200',
  REPORT: 'bg-amber-50 text-amber-700 border-amber-200',
  SOCIAL_POST: 'bg-pink-50 text-pink-700 border-pink-200',
  USER: 'bg-purple-50 text-purple-700 border-purple-200',
};

function formatDate(v?: string) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export function TrashManager() {
  const [entityType, setEntityType] = useState<TrashEntityType>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [items, setItems] = useState<TrashItemDto[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTrash = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await trashApi.list({
        entityType,
        search: search || undefined,
        page,
        limit,
      });
      setItems(res.items || []);
      setTotal(res.pagination?.total ?? 0);
      setTotalPages(res.pagination?.totalPages ?? 1);
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat daftar Trash');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, search, page, limit]);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const handleRestore = async (item: TrashItemDto) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await trashApi.restore(item.id);
      await loadTrash();
    } catch (err: any) {
      alert(err?.message || 'Gagal memulihkan item');
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (item: TrashItemDto) => {
    if (busyId) return;
    if (!confirm(`Hapus permanen "${item.title}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    setBusyId(item.id);
    try {
      await trashApi.permanentDelete(item.id);
      await loadTrash();
    } catch (err: any) {
      alert(err?.message || 'Gagal menghapus permanen');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md"
        >
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama, ID, atau keterangan item..."
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
          <button
            type="submit"
            className="px-3.5 py-2 bg-[#007A74] hover:bg-[#00615c] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
          >
            Cari
          </button>
        </form>

        <select
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value as TrashEntityType);
            setPage(1);
          }}
          className="px-3 py-2 text-xs font-medium bg-white border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:border-teal-500"
        >
          <option value="ALL">Semua Tipe</option>
          <option value="MERCHANT">Merchant</option>
          <option value="TICKET">Tiket</option>
          <option value="REPORT">Laporan</option>
          <option value="SOCIAL_POST">Post Sosmed</option>
          <option value="USER">User</option>
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Trash Table */}
      <AdminTableContainer>
        <div className="overflow-x-auto">
          <table className={ADMIN_TABLE_CLASSES.table}>
            <thead className={ADMIN_TABLE_CLASSES.thead}>
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-3 py-3">Tipe</th>
                <th className="px-3 py-3">Dihapus Oleh</th>
                <th className="px-3 py-3">Waktu Hapus</th>
                <th className="px-3 py-3">Sisa Waktu</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_CLASSES.tbody}>
              {loading ? (
                <KycTableRowSkeleton count={6} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                    Trash kosong. Item yang dihapus akan disimpan sementara selama 30 hari di sini.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900 text-xs">{item.title}</div>
                      <div className="text-[10px] text-gray-500">
                        {item.subtitle || item.entityId}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          TYPE_BADGE[item.entityType] || 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}
                      >
                        {item.entityType}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-700">{item.deletedByName}</td>
                    <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {formatDate(item.deletedAt)}
                    </td>
                    <td className="px-3 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        {item.daysRemaining} hari lagi
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleRestore(item)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                      >
                        Pulihkan
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handlePermanentDelete(item)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50 cursor-pointer"
                      >
                        Hapus Permanen
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          itemCount={items.length}
          loading={loading}
          onPageChange={setPage}
          onLimitChange={(sz: number) => {
            setLimit(sz);
            setPage(1);
          }}
        />
      </AdminTableContainer>
    </div>
  );
}
