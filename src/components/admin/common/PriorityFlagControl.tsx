"use client";

import React, { useState, useRef, useEffect } from 'react';
import {
  PRIORITY_FLAG_OPTIONS,
  type PriorityFlag,
  type PriorityFlagMeta,
} from '@/constants/api/admin/priorityFlag';

export function FlagDotBadge({
  meta,
  showLabel = false,
}: {
  meta: PriorityFlagMeta;
  showLabel?: boolean;
}) {
  return (
    <span
      title={`Prioritas: ${meta.label}`}
      className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-gray-700 shrink-0"
    >
      <svg
        className="w-3 h-3 shrink-0"
        style={{ color: meta.hex }}
        fill="currentColor"
        viewBox="0 0 20 20"
      >
        <path
          fillRule="evenodd"
          d="M3 6a3 3 0 013-3h10a1 1 0 01.8 1.6L14.25 8l2.55 3.4A1 1 0 0116 13H6a1 1 0 00-1 1v3a1 1 0 11-2 0V6z"
          clipRule="evenodd"
        />
      </svg>
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}

export function FlagFilterChips({
  value,
  onChange,
}: {
  value: 'all' | PriorityFlag;
  onChange: (next: 'all' | PriorityFlag) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <button
        type="button"
        onClick={() => onChange('all')}
        className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
          value === 'all'
            ? 'bg-[#00A896] text-white font-semibold'
            : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
        }`}
      >
        Semua
      </button>
      {PRIORITY_FLAG_OPTIONS.slice()
        .reverse()
        .map((opt) => {
          const active = value === opt.level;
          return (
            <button
              key={opt.level}
              type="button"
              onClick={() => onChange(opt.level)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00A896] text-white font-semibold'
                  : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: opt.hex }}
              />
              <span>{opt.label}</span>
            </button>
          );
        })}
    </div>
  );
}

export function FlagSelectorPopover({
  currentMeta,
  onSelect,
  disabled = false,
  align = 'right',
  direction = 'down',
}: {
  currentMeta: PriorityFlagMeta;
  onSelect: (flag: PriorityFlag) => void;
  disabled?: boolean;
  align?: 'left' | 'right';
  direction?: 'up' | 'down';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div className="relative inline-flex" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        title={`Flag Prioritas: ${currentMeta.label}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <svg
          className="w-4 h-4 shrink-0"
          style={{ color: currentMeta.hex }}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fillRule="evenodd"
            d="M3 6a3 3 0 013-3h10a1 1 0 01.8 1.6L14.25 8l2.55 3.4A1 1 0 0116 13H6a1 1 0 00-1 1v3a1 1 0 11-2 0V6z"
            clipRule="evenodd"
          />
        </svg>
        <span className="hidden sm:inline">{currentMeta.label}</span>
      </button>

      {open && (
        <div
          className={`absolute z-30 min-w-[155px] rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-1.5'}`}
        >
          {PRIORITY_FLAG_OPTIONS.slice()
            .reverse()
            .map((opt) => {
              const isCurrent = opt.level === currentMeta.level;
              return (
                <button
                  key={opt.level}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (!isCurrent) onSelect(opt.level);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    isCurrent ? 'bg-gray-100 text-gray-900' : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: opt.hex }}
                    />
                    <span>{opt.label}</span>
                  </span>
                  {isCurrent && <span className="text-[10px] text-teal-600">✓</span>}
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}
