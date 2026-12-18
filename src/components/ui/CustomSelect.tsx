"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  dotClass?: string;
  disabled?: boolean;
}

export interface CustomSelectProps<T extends string = string> {
  label?: string;
  labelClassName?: string;
  value: T;
  options: CustomSelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  align?: 'left' | 'right';
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  ariaLabel?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

export function CustomSelect<T extends string = string>({
  label,
  labelClassName = '',
  value,
  options,
  onChange,
  placeholder = 'Select...',
  disabled = false,
  size = 'md',
  align = 'left',
  className = '',
  triggerClassName = '',
  menuClassName = '',
  ariaLabel,
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(260, openUpward ? spaceAbove : spaceBelow));
    const minMenuWidth = Math.max(rect.width, 160);
    let left = align === 'right' ? rect.right - minMenuWidth : rect.left;
    if (left + minMenuWidth > viewportW - 8) {
      left = Math.max(8, viewportW - minMenuWidth - 8);
    }
    if (left < 8) left = 8;

    setMenuPos({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      width: minMenuWidth,
      maxHeight,
      openUpward,
    });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleScrollOrResize = (event: Event) => {
      if (event.target && menuRef.current?.contains(event.target as Node)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updatePosition]);

  const selected = options.find((opt) => opt.value === value);

  const sizeClasses =
    size === 'xs'
      ? 'px-2.5 py-1 text-xs rounded-lg'
      : size === 'sm'
        ? 'px-3 py-1.5 text-xs rounded-lg'
        : 'px-3 py-2 text-sm rounded-lg';

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className={`block text-xs font-medium text-gray-600 mb-1.5 ${labelClassName}`}>
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`w-full flex items-center justify-between gap-2 border bg-white text-left transition-all ${sizeClasses} ${
          disabled
            ? 'opacity-50 cursor-not-allowed bg-gray-50 border-gray-200 text-gray-400'
            : open
              ? 'border-[#00A896] ring-2 ring-[#00A896]/15 cursor-pointer'
              : 'border-gray-200 hover:border-gray-300 cursor-pointer'
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected?.dotClass && (
            <span className={`w-2 h-2 rounded-full shrink-0 ${selected.dotClass}`} />
          )}
          <span
            className={`truncate ${
              selected ? 'font-medium text-gray-900' : 'text-gray-400'
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
          {selected?.description && (
            <span className="text-xs text-gray-400 truncate hidden sm:inline">
              • {selected.description}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#00A896]' : ''
          }`}
        />
      </button>

      {open &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: menuPos.openUpward ? undefined : menuPos.top,
              bottom: menuPos.openUpward ? window.innerHeight - menuPos.top : undefined,
              left: menuPos.left,
              minWidth: menuPos.width,
              maxHeight: menuPos.maxHeight,
            }}
            className={`z-[9999] overflow-y-auto rounded-xl border border-gray-200 bg-white py-1.5 shadow-lg shadow-gray-900/10 ${menuClassName}`}
          >
            {options.length === 0 ? (
              <div className="px-3.5 py-2 text-xs text-gray-400">No options available</div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onClick={() => {
                      if (opt.disabled) return;
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left transition-colors ${
                      opt.disabled
                        ? 'opacity-45 cursor-not-allowed bg-gray-50/50'
                        : isSelected
                          ? 'bg-teal-50/70 cursor-pointer'
                          : 'hover:bg-gray-50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {opt.dotClass && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${opt.dotClass}`}
                        />
                      )}
                      <div className="min-w-0">
                        <div
                          className={`text-xs sm:text-sm font-medium truncate ${
                            isSelected ? 'text-[#008f80]' : 'text-gray-900'
                          }`}
                        >
                          {opt.label}
                        </div>
                        {opt.description && (
                          <div className="text-[11px] text-gray-500 leading-snug">
                            {opt.description}
                          </div>
                        )}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[#00A896] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
