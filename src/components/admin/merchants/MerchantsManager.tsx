"use client";

import React, { useCallback, useEffect, useState } from 'react';
import {
  merchantsApi,
  type RegisteredMerchantDetail,
  type RegisteredMerchantItem,
} from '@/constants/api/admin/merchants';
import {
  ADMIN_TABLE_CLASSES,
  AdminPagination,
  AdminTableContainer,
} from '@/components/admin/ui/AdminTable';
import { KycTableRowSkeleton } from '@/components/ui/Skeleton';

interface MerchantsManagerProps {
  readOnly?: boolean;
}

const STATUS_DOT: Record<string, { label: string; dotClass: string }> = {
  active: { label: 'Active', dotClass: 'bg-emerald-500' },
  draft: { label: 'Draft', dotClass: 'bg-gray-400' },
  suspended: { label: 'Suspended', dotClass: 'bg-amber-500' },
  banned: { label: 'Banned', dotClass: 'bg-rose-500' },
};

const TIER_LABEL: Record<string, string> = {
  premium: 'Premium',
  basic: 'Basic',
  free: 'Free',
};

function formatDate(v?: string) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function MerchantsManager({ readOnly = false }: MerchantsManagerProps) {
  const [status, setStatus] = useState('all');
  const [tier, setTier] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [items, setItems] = useState<RegisteredMerchantItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState<RegisteredMerchantDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [reasonDetail, setReasonDetail] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadMerchants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await merchantsApi.list({
        search: search || undefined,
        status,
        tier,
        page,
        limit,
      });
      setItems(res.items || []);
      setTotal(res.pagination?.total ?? 0);
      setTotalPages(res.pagination?.totalPages ?? 1);
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat daftar merchant');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [search, status, tier, page, limit]);

  useEffect(() => {
    loadMerchants();
  }, [loadMerchants]);

  const handleOpenDetail = async (businessId: string) => {
    setLoadingDetail(true);
    setReasonDetail('');
    try {
      const d = await merchantsApi.detail(businessId);
      setDetail(d);
    } catch (err: any) {
      alert(err?.message || 'Gagal memuat detail merchant');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleUpdateStatus = async (nextStatus: 'active' | 'suspended' | 'banned') => {
    if (!detail || updatingStatus || readOnly) return;
    setUpdatingStatus(true);
    try {
      await merchantsApi.updateStatus(detail.business_id, {
        status: nextStatus,
        reasonDetail: reasonDetail.trim() || undefined,
      });
      setDetail((prev) => (prev ? { ...prev, status: nextStatus, is_active: nextStatus === 'active' } : prev));
      setReasonDetail('');
      await loadMerchants();
    } catch (err: any) {
      alert(err?.message || 'Gagal memperbarui status merchant');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleMoveToTrash = async () => {
    if (!detail || updatingStatus || readOnly) return;
    if (!confirm(`Pindahkan "${detail.business_name}" ke Trash? (Disimpan 30 hari dan bisa dipulihkan.)`)) return;
    setUpdatingStatus(true);
    try {
      await merchantsApi.softDelete(detail.business_id);
      setDetail(null);
      await loadMerchants();
    } catch (err: any) {
      alert(err?.message || 'Gagal memindahkan merchant ke Trash');
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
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
            placeholder="Cari nama merchant, handle, kota, atau pemilik..."
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
          <button
            type="submit"
            className="px-3.5 py-2 bg-[#007A74] hover:bg-[#00615c] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
          >
            Cari
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-medium bg-white border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:border-teal-500"
          >
            <option value="all">Semua Status</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="suspended">Suspended</option>
            <option value="banned">Banned</option>
          </select>

          <select
            value={tier}
            onChange={(e) => {
              setTier(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-medium bg-white border border-gray-200 rounded-lg text-gray-700 focus:outline-none focus:border-teal-500"
          >
            <option value="all">Semua Paket</option>
            <option value="free">Free</option>
            <option value="basic">Basic</option>
            <option value="premium">Premium</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Merchants Table */}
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
            onLimitChange={(sz: number) => {
              setLimit(sz);
              setPage(1);
            }}
          />
        }
      >
        <table className={ADMIN_TABLE_CLASSES.table}>
            <thead className={ADMIN_TABLE_CLASSES.thead}>
              <tr>
                <th className="px-4 py-3">Merchant</th>
                <th className="px-3 py-3">Pemilik</th>
                <th className="px-3 py-3">Lokasi</th>
                <th className="px-3 py-3">Paket</th>
                <th className="px-3 py-3">Produk</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Terdaftar</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_CLASSES.tbody}>
              {loading ? (
                <KycTableRowSkeleton count={8} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                    Tidak ada merchant terdaftar yang sesuai filter.
                  </td>
                </tr>
              ) : (
                items.map((m) => (
                  <tr
                    key={m.business_id}
                    onClick={() => handleOpenDetail(m.business_id)}
                    className="hover:bg-teal-50/35 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={m.logo_url || '/assets/avatars/starter-photo-profile.jpg'}
                          alt={m.business_name}
                          onError={(e) => {
                            e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
                          }}
                          className="w-8 h-8 rounded-lg object-cover border border-gray-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-900 truncate max-w-[180px]">
                            {m.business_name}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">
                            @{m.handle || m.business_id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-xs font-medium text-gray-800 truncate max-w-[140px]">
                        {m.owner?.name || '-'}
                      </div>
                      <div className="text-[10px] text-gray-500 truncate max-w-[160px]">
                        {m.owner?.email || m.owner?.phone || '-'}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-600">
                      {m.city || m.province ? `${m.city || ''}${m.city && m.province ? ', ' : ''}${m.province || ''}` : '-'}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700">
                        {TIER_LABEL[m.subscription_tier] || m.subscription_tier || 'Free'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-700 font-medium tabular-nums">
                      {m.product_count}
                    </td>
                    <td className="px-3 py-3">
                      {(() => {
                        const st = STATUS_DOT[m.status] || { label: m.status || '-', dotClass: 'bg-gray-400' };
                        return (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${st.dotClass}`} />
                            {st.label}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap tabular-nums">
                      {formatDate(m.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDetail(m.business_id);
                        }}
                        className={ADMIN_TABLE_CLASSES.actionBtn}
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
      </AdminTableContainer>

      {/* Detail & Moderation Modal */}
      {(detail || loadingDetail) && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => !loadingDetail && setDetail(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {loadingDetail ? (
              <div className="py-10 text-center text-sm text-gray-500">Memuat detail merchant...</div>
            ) : detail ? (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={detail.logo_url || '/assets/avatars/starter-photo-profile.jpg'}
                      alt={detail.business_name}
                      className="w-12 h-12 rounded-xl object-cover border border-gray-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-gray-900 truncate">
                        {detail.business_name}
                      </h3>
                      <p className="text-xs text-gray-500">
                        @{detail.handle || detail.business_id} • {detail.store_type || 'Merchant'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    className="text-gray-400 hover:text-gray-700 text-sm font-bold px-2 py-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-gray-50 rounded-lg p-2.5">
                    <span className="text-gray-400 block">Status</span>
                    <span className="font-semibold text-gray-900 capitalize">{detail.status}</span>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-2.5">
                    <span className="text-gray-400 block">Paket</span>
                    <span className="font-semibold text-gray-900 uppercase">{detail.subscription_tier}</span>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-2.5">
                    <span className="text-gray-400 block">Pemilik</span>
                    <span className="font-semibold text-gray-900">{detail.owner?.name}</span>
                    <span className="text-[11px] text-gray-500 block">{detail.owner?.email || detail.owner?.phone || '-'}</span>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-2.5">
                    <span className="text-gray-400 block">Produk &amp; Laporan</span>
                    <span className="font-semibold text-gray-900">
                      {detail.product_count} Produk • {detail.report_count} Laporan
                    </span>
                  </div>
                </div>

                {detail.business_details && (
                  <div className="text-xs">
                    <span className="text-gray-400 block mb-1">Deskripsi</span>
                    <p className="text-gray-700 bg-gray-50 rounded-lg p-2.5">{detail.business_details}</p>
                  </div>
                )}

                {!readOnly && (
                  <div className="border-t border-gray-100 pt-3 space-y-2.5">
                    <label className="text-xs font-semibold text-gray-700 block">
                      Moderasi Status Merchant
                    </label>
                    <input
                      type="text"
                      value={reasonDetail}
                      onChange={(e) => setReasonDetail(e.target.value)}
                      placeholder="Catatan / alasan perubahan status (opsional)..."
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-teal-500"
                    />
                    <div className="flex flex-wrap gap-2">
                      {detail.status !== 'active' && (
                        <button
                          type="button"
                          disabled={updatingStatus}
                          onClick={() => handleUpdateStatus('active')}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          Aktifkan
                        </button>
                      )}
                      {detail.status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={updatingStatus}
                          onClick={() => handleUpdateStatus('suspended')}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          Suspend
                        </button>
                      )}
                      {detail.status !== 'banned' && (
                        <button
                          type="button"
                          disabled={updatingStatus}
                          onClick={() => handleUpdateStatus('banned')}
                          className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          Ban Permanen
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={handleMoveToTrash}
                        className="px-3 py-1.5 bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer ml-auto"
                      >
                        Pindahkan ke Trash
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
