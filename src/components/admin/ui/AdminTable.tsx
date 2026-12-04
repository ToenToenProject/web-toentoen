"use client";

import React, { useState } from 'react';
import { ShowEntriesDropdown } from '@/components/common/ShowEntriesDropdown';

export const ADMIN_TABLE_CLASSES = {
  page: 'w-full bg-[#F8FAFB] min-h-screen p-4 sm:p-6 space-y-5',
  filterBar:
    'bg-white border border-gray-200/90 rounded-xl p-3.5 shadow-2xs flex flex-wrap gap-2.5 items-center',
  select:
    'bg-gray-50/70 hover:bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-colors cursor-pointer',
  searchInput:
    'w-full bg-gray-50/70 focus:bg-white border border-gray-200 rounded-lg pl-9 pr-8 py-2 text-xs sm:text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-colors',
  refreshBtn:
    'inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 border border-gray-200 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-gray-700 transition-colors cursor-pointer shadow-2xs',
  tableCard: 'bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden',
  tableScroll: 'overflow-auto max-h-[calc(100vh-310px)] min-h-[260px] custom-scrollbar',
  table: 'w-full text-left text-xs sm:text-[13px] text-gray-800 border-collapse',
  thead:
    'sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider',
  tbody: 'divide-y divide-gray-100 bg-white',
  tr: 'hover:bg-teal-50/35 transition-colors',
  actionBtn:
    'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 hover:text-gray-900 border border-gray-200 shadow-2xs transition-colors cursor-pointer whitespace-nowrap',
};

interface AdminTableContainerProps {
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxHeightClass?: string;
}

export function AdminTableContainer({
  children,
  footer,
  maxHeightClass = 'max-h-[calc(100vh-310px)]',
}: AdminTableContainerProps) {
  return (
    <div className={ADMIN_TABLE_CLASSES.tableCard}>
      <div className={`overflow-auto ${maxHeightClass} custom-scrollbar`}>{children}</div>
      {footer && (
        <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-200/80">{footer}</div>
      )}
    </div>
  );
}

interface AdminPaginationProps {
  page: number;
  limit: number;
  total?: number | null;
  totalPages?: number | null;
  itemCount: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  limitOptions?: number[];
}

function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function AdminPagination({
  page,
  limit,
  total,
  totalPages,
  itemCount,
  loading = false,
  onPageChange,
  onLimitChange,
  limitOptions = [10, 25, 50, 100],
}: AdminPaginationProps) {
  const [jumpInput, setJumpInput] = useState('');
  const computedTotalPages =
    totalPages != null && totalPages > 0
      ? totalPages
      : total != null && total > 0
        ? Math.ceil(total / limit)
        : null;

  const hasNext =
    computedTotalPages != null ? page < computedTotalPages : itemCount >= limit;

  const startIndex = itemCount === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = itemCount === 0 ? 0 : (page - 1) * limit + itemCount;

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseInt(jumpInput, 10);
    if (!Number.isNaN(target) && target >= 1) {
      const clamped = computedTotalPages ? Math.min(target, computedTotalPages) : target;
      onPageChange(clamped);
      setJumpInput('');
    }
  };

  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-xs text-gray-600">
      <div className="flex flex-wrap items-center gap-3">
        <ShowEntriesDropdown
          value={limit}
          options={limitOptions}
          onChange={(val) => onLimitChange(val)}
        />
        <span className="text-gray-500 tabular-nums">
          {total != null ? (
            <>
              Menampilkan <strong className="text-gray-800">{startIndex}–{endIndex}</strong> dari{' '}
              <strong className="text-gray-800">{total}</strong> data
            </>
          ) : (
            <>
              Halaman <strong className="text-gray-800">{page}</strong>
              {computedTotalPages ? ` dari ${computedTotalPages}` : ''}
              {itemCount > 0 ? ` · ${itemCount} data` : ''}
            </>
          )}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1 || loading}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          Sebelumnya
        </button>

        {computedTotalPages != null &&
          getPageNumbers(page, computedTotalPages).map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`el-${idx}`} className="px-1.5 text-gray-400 select-none">
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                disabled={loading}
                onClick={() => onPageChange(item)}
                className={`min-w-7 h-7 px-2 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                  item === page
                    ? 'bg-[#00A896] text-white shadow-2xs'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {item}
              </button>
            )
          )}

        <button
          type="button"
          disabled={!hasNext || loading}
          onClick={() => onPageChange(page + 1)}
          className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          Berikutnya
        </button>

        {computedTotalPages != null && computedTotalPages > 4 && (
          <form onSubmit={handleJump} className="flex items-center gap-1 ml-1 pl-2 border-l border-gray-200">
            <span className="text-[11px] text-gray-400">Hal:</span>
            <input
              type="number"
              min={1}
              max={computedTotalPages}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={String(page)}
              className="w-12 px-1.5 py-1 text-xs text-center border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-teal-500 tabular-nums"
            />
          </form>
        )}
      </div>
    </div>
  );
}
