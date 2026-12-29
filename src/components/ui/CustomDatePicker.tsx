"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIso(iso: string): Date {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return new Date();
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDisplay(iso: string): string {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 'Select date';
  const monthIdx = Number(m[2]) - 1;
  return `${Number(m[3])} ${SHORT_MONTHS[monthIdx] || m[2]} ${m[1]}`;
}

export interface CustomDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  align?: 'left' | 'right';
  className?: string;
  ariaLabel?: string;
}

export const CustomDatePicker: React.FC<CustomDatePickerProps> = ({
  value,
  onChange,
  disabled = false,
  size = 'sm',
  align = 'left',
  className = '',
  ariaLabel = 'Select date',
}) => {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState<Date>(() => parseIso(value));
  const [pos, setPos] = useState<{ top: number; left: number; openUpward: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      const parsed = parseIso(value);
      setViewDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [open, value]);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuW = 280;
    const menuH = 310;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < menuH && spaceAbove > spaceBelow;
    let left = align === 'right' ? rect.right - menuW : rect.left;
    if (left + menuW > window.innerWidth - 8) left = Math.max(8, window.innerWidth - menuW - 8);
    if (left < 8) left = 8;

    setPos({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      openUpward,
    });
  }, [align]);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !menuRef.current?.contains(t)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePosition]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();
  const todayIso = toIso(new Date());

  const sizeClasses =
    size === 'xs'
      ? 'px-2.5 py-1.5 text-xs rounded-lg'
      : size === 'sm'
        ? 'px-3 py-2 text-xs rounded-xl'
        : 'px-3.5 py-2.5 text-sm rounded-xl';

  const cells: Array<{ day: number; inMonth: boolean; iso: string }> = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, daysInPrev - i);
    cells.push({ day: d.getDate(), inMonth: false, iso: toIso(d) });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    cells.push({ day: d, inMonth: true, iso: toIso(dt) });
  }
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const dt = new Date(year, month + 1, d);
    cells.push({ day: d, inMonth: false, iso: toIso(dt) });
  }

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((p) => !p)}
        className={`w-full flex items-center justify-between gap-2 border bg-white text-left font-semibold transition-all ${sizeClasses} ${
          disabled
            ? 'opacity-55 cursor-not-allowed bg-gray-100 border-gray-200 text-gray-500'
            : open
              ? 'border-[#00A896] ring-2 ring-[#00A896]/15 text-gray-900 cursor-pointer'
              : 'border-gray-200 hover:border-gray-300 text-gray-900 cursor-pointer'
        }`}
      >
        <span className="truncate">{formatDisplay(value)}</span>
        <Calendar className={`w-3.5 h-3.5 shrink-0 ${open ? 'text-[#00A896]' : 'text-gray-400'}`} />
      </button>

      {open &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              width: 280,
              transform: pos.openUpward ? 'translateY(-100%)' : undefined,
              zIndex: 9999,
            }}
            className="bg-white rounded-2xl shadow-xl border border-gray-200/90 p-3.5 select-none animate-in fade-in duration-100"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() => setViewDate(new Date(year, month - 1, 1))}
                className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-600 cursor-pointer transition-colors"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-gray-900">
                {MONTH_NAMES[month]} {year}
              </span>
              <button
                type="button"
                onClick={() => setViewDate(new Date(year, month + 1, 1))}
                className="w-7 h-7 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-600 cursor-pointer transition-colors"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Day headers */}
            <div className="grid grid-cols-7 gap-1 mb-1">
              {DAY_HEADERS.map((d) => (
                <div key={d} className="text-center text-[10px] font-bold text-gray-400 py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1">
              {cells.map((c) => {
                const isSelected = c.iso === value;
                const isToday = c.iso === todayIso;
                return (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => {
                      onChange(c.iso);
                      setOpen(false);
                    }}
                    className={`h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#00A896] text-white shadow-xs'
                        : isToday
                          ? 'bg-teal-50 text-[#007A74] ring-1 ring-teal-200'
                          : c.inMonth
                            ? 'text-gray-800 hover:bg-gray-100'
                            : 'text-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {c.day}
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="text-[11px] font-bold text-[#00A896] hover:text-[#008f80] px-2 py-1 rounded-md hover:bg-teal-50 cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[11px] font-semibold text-gray-500 hover:text-gray-800 px-2 py-1 rounded-md hover:bg-gray-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
