"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Search, Trash2, RefreshCw, X } from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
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

const TYPE_BADGE: Record<string, string> = {
  MERCHANT: 'bg-teal-50 text-teal-700 border-teal-200',
  TICKET: 'bg-blue-50 text-blue-700 border-blue-200',
  REPORT: 'bg-amber-50 text-amber-700 border-amber-200',
  SOCIAL_POST: 'bg-pink-50 text-pink-700 border-pink-200',
  USER: 'bg-purple-50 text-purple-700 border-purple-200',
};

const TYPE_LABEL: Record<string, string> = {
  MERCHANT: 'Merchant',
  TICKET: 'Ticket',
  REPORT: 'Report',
  SOCIAL_POST: 'Social Post',
  USER: 'User',
};

function formatDate(v?: string) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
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
      setError(err?.message || 'Failed to load Trash list');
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
      alert(err?.message || 'Failed to restore item');
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (item: TrashItemDto) => {
    if (busyId) return;
    if (!confirm(`Permanently delete "${item.title}"? This action cannot be undone.`)) return;
    setBusyId(item.id);
    try {
      await trashApi.permanentDelete(item.id);
      await loadTrash();
    } catch (err: any) {
      alert(err?.message || 'Failed to permanently delete item');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className={ADMIN_TABLE_CLASSES.filterBar}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="relative flex-1 min-w-[240px] flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, ID, or item details..."
              className={ADMIN_TABLE_CLASSES.searchInput}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 bg-[#007A74] hover:bg-[#00615c] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
          >
            Search
          </button>
        </form>

        <CustomSelect<TrashEntityType>
          size="sm"
          className="min-w-[150px]"
          value={entityType}
          onChange={(val) => {
            setEntityType(val);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'All Types' },
            { value: 'MERCHANT', label: 'Merchant' },
            { value: 'TICKET', label: 'Ticket' },
            { value: 'REPORT', label: 'Report' },
            { value: 'SOCIAL_POST', label: 'Social Post' },
            { value: 'USER', label: 'User' },
          ]}
        />

        <button
          type="button"
          onClick={loadTrash}
          disabled={loading}
          className={ADMIN_TABLE_CLASSES.refreshBtn}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Trash Table */}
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
              <th className="px-4 py-3">Item</th>
              <th className="px-3 py-3 whitespace-nowrap">Type</th>
              <th className="px-3 py-3 whitespace-nowrap">Deleted By</th>
              <th className="px-3 py-3 whitespace-nowrap">Deleted At</th>
              <th className="px-3 py-3 whitespace-nowrap">Time Remaining</th>
              <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE_CLASSES.tbody}>
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-4 py-3.5">
                    <div className="h-3.5 w-40 bg-gray-200 rounded mb-1.5" />
                    <div className="h-2.5 w-28 bg-gray-100 rounded" />
                  </td>
                  <td className="px-3 py-3.5"><div className="h-5 w-20 bg-gray-200 rounded-full" /></td>
                  <td className="px-3 py-3.5"><div className="h-3.5 w-24 bg-gray-200 rounded" /></td>
                  <td className="px-3 py-3.5"><div className="h-3.5 w-28 bg-gray-200 rounded" /></td>
                  <td className="px-3 py-3.5"><div className="h-5 w-20 bg-gray-200 rounded-full" /></td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex gap-2">
                      <div className="h-7 w-20 bg-gray-200 rounded-lg" />
                      <div className="h-7 w-28 bg-gray-100 rounded-lg" />
                    </div>
                  </td>
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-14 text-center text-gray-400 text-xs sm:text-sm">
                  Trash is empty. Deleted items are temporarily stored here for 30 days.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className={ADMIN_TABLE_CLASSES.tr}>
                  <td className="px-4 py-3 max-w-[280px]">
                    <div className="font-semibold text-gray-900 text-xs sm:text-[13px] truncate" title={item.title}>
                      {item.title}
                    </div>
                    <div className="text-[11px] text-gray-500 truncate mt-0.5" title={item.subtitle || item.entityId}>
                      {item.subtitle || item.entityId}
                    </div>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        TYPE_BADGE[item.entityType] || 'bg-gray-100 text-gray-600 border-gray-200'
                      }`}
                    >
                      {TYPE_LABEL[item.entityType] || item.entityType}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-gray-700 whitespace-nowrap">
                    {item.deletedByName || '-'}
                  </td>
                  <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap tabular-nums">
                    {formatDate(item.deletedAt)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        item.daysRemaining <= 3
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {item.daysRemaining} {item.daysRemaining === 1 ? 'day' : 'days'} left
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleRestore(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handlePermanentDelete(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Permanently
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminTableContainer>
    </div>
  );
}
