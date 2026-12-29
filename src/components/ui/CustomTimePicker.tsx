"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock } from 'lucide-react';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const QUICK_PRESETS = ['08:00', '09:00', '10:00', '13:00'];

export interface CustomTimePickerProps {
  value: string; // HH:mm
  onChange?: (time: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  size?: 'xs' | 'sm' | 'md';
  align?: 'left' | 'right';
  className?: string;
  ariaLabel?: string;
}

export const CustomTimePicker: React.FC<CustomTimePickerProps> = ({
  value,
  onChange,
  disabled = false,
  readOnly = false,
  size = 'sm',
  align = 'left',
  className = '',
  ariaLabel = 'Select time',
}) => {
  const isLocked = disabled || readOnly;
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; openUpward: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minListRef = useRef<HTMLDivElement>(null);

  const [selHour, selMin] = /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value.split(':')
    : ['09', '00'];

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuW = 224;
    const menuH = 268;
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
    if (!open) return;
    updatePosition();
    // Scroll active hour & minute into view
    requestAnimationFrame(() => {
      const hBtn = hourListRef.current?.querySelector(`[data-hour="${selHour}"]`) as HTMLElement | null;
      const mBtn = minListRef.current?.querySelector(`[data-min="${selMin}"]`) as HTMLElement | null;
      hBtn?.scrollIntoView({ block: 'center' });
      mBtn?.scrollIntoView({ block: 'center' });
    });
  }, [open, updatePosition, selHour, selMin]);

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
    const onScrollOrResize = (e: Event) => {
      if (e.target && menuRef.current?.contains(e.target as Node)) return;
      updatePosition();
    };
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

  const sizeClasses =
    size === 'xs'
      ? 'px-2.5 py-1.5 text-xs rounded-lg'
      : size === 'sm'
        ? 'px-3 py-2 text-xs rounded-xl'
        : 'px-3.5 py-2.5 text-sm rounded-xl';

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={isLocked}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => !isLocked && setOpen((p) => !p)}
        className={`w-full flex items-center justify-between gap-2 border text-left font-mono font-semibold transition-all ${sizeClasses} ${
          isLocked
            ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed'
            : open
              ? 'bg-white border-[#00A896] ring-2 ring-[#00A896]/15 text-gray-900 cursor-pointer'
              : 'bg-white border-gray-200 hover:border-gray-300 text-gray-900 cursor-pointer'
        }`}
      >
        <span>{`${selHour}:${selMin}`}</span>
        <Clock className={`w-3.5 h-3.5 shrink-0 ${isLocked ? 'text-gray-400' : open ? 'text-[#00A896]' : 'text-gray-400'}`} />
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
              width: 224,
              transform: pos.openUpward ? 'translateY(-100%)' : undefined,
              zIndex: 9999,
            }}
            className="bg-white rounded-2xl shadow-xl border border-gray-200/90 p-3 select-none animate-in fade-in duration-100"
          >
            {/* Column labels */}
            <div className="grid grid-cols-2 gap-2 pb-1.5 mb-1.5 border-b border-gray-100 text-center text-[10px] font-bold uppercase tracking-wider text-gray-400">
              <span>Hour</span>
              <span>Minute</span>
            </div>

            {/* Two columns */}
            <div className="grid grid-cols-2 gap-2 h-44">
              <div ref={hourListRef} className="overflow-y-auto pr-1 space-y-0.5 custom-scrollbar">
                {HOURS.map((h) => {
                  const active = h === selHour;
                  return (
                    <button
                      key={h}
                      type="button"
                      data-hour={h}
                      onClick={() => onChange?.(`${h}:${selMin}`)}
                      className={`w-full py-1.5 rounded-lg text-xs font-mono font-semibold text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00A896] text-white shadow-2xs'
                          : 'text-gray-700 hover:bg-teal-50 hover:text-[#007A74]'
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
              <div ref={minListRef} className="overflow-y-auto pr-1 space-y-0.5 custom-scrollbar">
                {MINUTES.map((m) => {
                  const active = m === selMin;
                  return (
                    <button
                      key={m}
                      type="button"
                      data-min={m}
                      onClick={() => {
                        onChange?.(`${selHour}:${m}`);
                        setOpen(false);
                      }}
                      className={`w-full py-1.5 rounded-lg text-xs font-mono font-semibold text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00A896] text-white shadow-2xs'
                          : 'text-gray-700 hover:bg-teal-50 hover:text-[#007A74]'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick presets */}
            <div className="flex items-center justify-between gap-1 pt-2.5 mt-2 border-t border-gray-100">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onChange?.(preset);
                    setOpen(false);
                  }}
                  className={`flex-1 py-1 rounded-md text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                    value === preset
                      ? 'bg-teal-100 text-[#007A74]'
                      : 'bg-gray-50 hover:bg-teal-50 text-gray-600 hover:text-[#007A74]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
