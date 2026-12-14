"use client";

import React, { useState, useEffect } from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';

interface DatePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: Date;
  selectedEndDate?: Date | null;
  onApply: (
    date: Date,
    formattedLabel: string,
    isoDate: string,
    period?: string,
    endDate?: Date,
    isoEndDate?: string
  ) => void;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const SHORT_MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function normalizeDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseIsoDate(iso: string): Date | null {
  if (!iso) return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function DatePickerModal({
  isOpen,
  onClose,
  selectedDate,
  selectedEndDate,
  onApply,
}: DatePickerModalProps) {
  const today = normalizeDay(new Date());
  const [viewDate, setViewDate] = useState<Date>(normalizeDay(selectedDate || today));
  const [rangeStart, setRangeStart] = useState<Date>(normalizeDay(selectedDate || today));
  const [rangeEnd, setRangeEnd] = useState<Date>(normalizeDay(selectedEndDate || selectedDate || today));
  const [pickingEnd, setPickingEnd] = useState<boolean>(false);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<string>("today");

  useEffect(() => {
    if (isOpen) {
      const start = normalizeDay(selectedDate || today);
      const end = normalizeDay(selectedEndDate || selectedDate || today);
      setViewDate(new Date(start.getFullYear(), start.getMonth(), 1));
      setRangeStart(start <= end ? start : end);
      setRangeEnd(start <= end ? end : start);
      setPickingEnd(false);
      setHoverDate(null);
    }
  }, [isOpen, selectedDate, selectedEndDate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentYear = viewDate.getFullYear();
  const currentMonth = viewDate.getMonth();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

  const handlePrevMonth = () => {
    setViewDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setViewDate(new Date(parseInt(e.target.value, 10), currentMonth, 1));
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setViewDate(new Date(currentYear, parseInt(e.target.value, 10), 1));
  };

  const handleSelectDay = (day: number) => {
    const clicked = new Date(currentYear, currentMonth, day);
    setSelectedPreset("custom");

    if (!pickingEnd) {
      setRangeStart(clicked);
      setRangeEnd(clicked);
      setPickingEnd(true);
    } else {
      if (clicked < rangeStart) {
        setRangeEnd(rangeStart);
        setRangeStart(clicked);
      } else {
        setRangeEnd(clicked);
      }
      setPickingEnd(false);
      setHoverDate(null);
    }
  };

  const handleStartInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseIsoDate(e.target.value);
    if (!parsed) return;
    setSelectedPreset("custom");
    setRangeStart(parsed);
    if (parsed > rangeEnd) {
      setRangeEnd(parsed);
    }
    setViewDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    setPickingEnd(false);
  };

  const handleEndInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseIsoDate(e.target.value);
    if (!parsed) return;
    setSelectedPreset("custom");
    if (parsed < rangeStart) {
      setRangeEnd(rangeStart);
      setRangeStart(parsed);
    } else {
      setRangeEnd(parsed);
    }
    setViewDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    setPickingEnd(false);
  };

  const formatSingleLabel = (date: Date) => {
    const isToday = date.toDateString() === today.toDateString();
    const dayName = new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(date);
    const day = date.getDate();
    const month = MONTH_NAMES[date.getMonth()];
    const year = date.getFullYear();
    return isToday ? `Hari Ini, ${day} ${month} ${year}` : `${dayName}, ${day} ${month} ${year}`;
  };

  const formatRangeOutput = (start: Date, end: Date) => {
    const s = start <= end ? start : end;
    const e = start <= end ? end : start;
    const isSameDay = s.toDateString() === e.toDateString();

    const formattedLabel = isSameDay
      ? formatSingleLabel(s)
      : s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()
        ? `${s.getDate()} - ${e.getDate()} ${MONTH_NAMES[e.getMonth()]} ${e.getFullYear()}`
        : s.getFullYear() === e.getFullYear()
          ? `${s.getDate()} ${SHORT_MONTH_NAMES[s.getMonth()]} - ${e.getDate()} ${SHORT_MONTH_NAMES[e.getMonth()]} ${e.getFullYear()}`
          : `${s.getDate()} ${SHORT_MONTH_NAMES[s.getMonth()]} ${s.getFullYear()} - ${e.getDate()} ${SHORT_MONTH_NAMES[e.getMonth()]} ${e.getFullYear()}`;

    return {
      formattedLabel,
      isoStart: toIsoDate(s),
      isoEnd: toIsoDate(e),
      startDate: s,
      endDate: e,
    };
  };

  const handleApplyPreset = (preset: 'today' | 'yesterday' | 'this_week' | 'this_month') => {
    let start = new Date(today);
    let end = new Date(today);

    if (preset === 'yesterday') {
      start.setDate(start.getDate() - 1);
      end = new Date(start);
    } else if (preset === 'this_week') {
      start.setDate(start.getDate() - 6);
    } else if (preset === 'this_month') {
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    }

    setRangeStart(start);
    setRangeEnd(end);
    setViewDate(new Date(start.getFullYear(), start.getMonth(), 1));
    setPickingEnd(false);
    setSelectedPreset(preset);

    const out = formatRangeOutput(start, end);
    onApply(out.startDate, out.formattedLabel, out.isoStart, preset, out.endDate, out.isoEnd);
    onClose();
  };

  const handleConfirm = () => {
    const out = formatRangeOutput(rangeStart, rangeEnd);
    onApply(out.startDate, out.formattedLabel, out.isoStart, selectedPreset, out.endDate, out.isoEnd);
    onClose();
  };

  const baseYear = today.getFullYear();
  const yearOptions = Array.from({ length: 11 }, (_, i) => baseYear - 5 + i);

  const effectiveEnd = pickingEnd && hoverDate ? hoverDate : rangeEnd;
  const visualStart = rangeStart <= effectiveEnd ? rangeStart : effectiveEnd;
  const visualEnd = rangeStart <= effectiveEnd ? effectiveEnd : rangeStart;
  const previewOutput = formatRangeOutput(rangeStart, rangeEnd);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
      <div className="fixed inset-0" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden animate-scaleUp"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/80">
          <div>
            <h3 className="text-base font-bold text-gray-900">Pilih Tanggal Dashboard</h3>
            <p className="text-xs text-gray-500 mt-0.5">Pilih tanggal tunggal atau rentang tanggal &amp; bulan</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 rounded-full transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Konten Utama */}
        <div className="p-6">
          {/* Preset Cepat */}
          <div className="grid grid-cols-4 gap-2 mb-4">
            {[
              { id: 'today', label: 'Hari Ini' },
              { id: 'yesterday', label: 'Kemarin' },
              { id: 'this_week', label: '7 Hari' },
              { id: 'this_month', label: 'Bulan Ini' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => handleApplyPreset(p.id as any)}
                className={`py-1.5 px-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer text-center ${
                  selectedPreset === p.id
                    ? 'bg-teal-50 border-teal-500 text-teal-700 shadow-xs'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Input Rentang Tanggal (Dari - Sampai) */}
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 mb-1">Dari Tanggal</label>
              <input
                type="date"
                value={toIsoDate(rangeStart)}
                onChange={handleStartInputChange}
                className="w-full px-2.5 py-1.5 text-xs font-semibold text-gray-800 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-500 mb-1">Sampai Tanggal</label>
              <input
                type="date"
                value={toIsoDate(rangeEnd)}
                onChange={handleEndInputChange}
                className="w-full px-2.5 py-1.5 text-xs font-semibold text-gray-800 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
              />
            </div>
          </div>

          {/* Kalender Header (Bulan, Tahun, Navigasi) */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CustomSelect
                size="xs"
                className="min-w-[110px]"
                triggerClassName="bg-gray-100/80 hover:bg-gray-100 font-bold"
                value={String(currentMonth)}
                onChange={(val) =>
                  handleMonthChange({ target: { value: val } } as React.ChangeEvent<HTMLSelectElement>)
                }
                options={MONTH_NAMES.map((m, idx) => ({
                  value: String(idx),
                  label: m,
                }))}
              />

              <CustomSelect
                size="xs"
                className="min-w-[82px]"
                triggerClassName="bg-gray-100/80 hover:bg-gray-100 font-bold"
                value={String(currentYear)}
                onChange={(val) =>
                  handleYearChange({ target: { value: val } } as React.ChangeEvent<HTMLSelectElement>)
                }
                options={yearOptions.map((y) => ({
                  value: String(y),
                  label: String(y),
                }))}
              />
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Bulan Sebelumnya"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={handleNextMonth}
                className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Bulan Berikutnya"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>

          {/* Grid Nama Hari */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAY_NAMES.map((day, idx) => (
              <span key={idx} className="text-[11px] font-bold text-gray-400 py-1">
                {day}
              </span>
            ))}
          </div>

          {/* Grid Tanggal */}
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => {
              const dayNum = daysInPrevMonth - firstDayOfMonth + i + 1;
              return (
                <div
                  key={`prev-${i}`}
                  className="py-2 text-xs text-gray-300 font-medium select-none"
                >
                  {dayNum}
                </div>
              );
            })}

            {Array.from({ length: daysInCurrentMonth }).map((_, i) => {
              const dayNum = i + 1;
              const cellDate = new Date(currentYear, currentMonth, dayNum);
              const isStart = cellDate.getTime() === visualStart.getTime();
              const isEnd = cellDate.getTime() === visualEnd.getTime();
              const isInRange = cellDate > visualStart && cellDate < visualEnd;
              const isCurrentRealToday = cellDate.getTime() === today.getTime();

              return (
                <button
                  key={`curr-${dayNum}`}
                  type="button"
                  onClick={() => handleSelectDay(dayNum)}
                  onMouseEnter={() => pickingEnd && setHoverDate(cellDate)}
                  onMouseLeave={() => pickingEnd && setHoverDate(null)}
                  className={`py-2 text-xs font-semibold transition-all cursor-pointer relative ${
                    isStart && isEnd
                      ? 'bg-teal-600 text-white rounded-lg shadow-sm font-bold'
                      : isStart
                        ? 'bg-teal-600 text-white rounded-l-lg shadow-sm font-bold'
                        : isEnd
                          ? 'bg-teal-600 text-white rounded-r-lg shadow-sm font-bold'
                          : isInRange
                            ? 'bg-teal-50 text-teal-800'
                            : isCurrentRealToday
                              ? 'text-teal-700 bg-teal-50/70 rounded-lg font-bold hover:bg-teal-100'
                              : 'text-gray-800 rounded-lg hover:bg-gray-100'
                  }`}
                >
                  {dayNum}
                  {isCurrentRealToday && !isStart && !isEnd && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-teal-600" />
                  )}
                </button>
              );
            })}
          </div>

          {pickingEnd && (
            <p className="mt-2.5 text-[11px] text-teal-700 font-medium text-center">
              Klik tanggal akhir di kalender (boleh pindah bulan/tahun)
            </p>
          )}

          {/* Info Tanggal Terpilih */}
          <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-gray-500 shrink-0">Periode dipilih:</span>
            <span className="font-bold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-200/60 truncate">
              {previewOutput.formattedLabel}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 bg-gray-50 border-t border-gray-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-200/60 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            onClick={handleConfirm}
            className="px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 active:scale-95 rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>Terapkan Periode</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
