"use client";

import React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

interface ConfirmSolveModalProps {
  open: boolean;
  title?: string;
  itemLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmSolveModal({
  open,
  title = 'Konfirmasi Selesaikan Kasus (Solved)',
  itemLabel,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmSolveModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      onClick={() => !loading && onCancel()}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-gray-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">{title}</h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="p-1 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs text-gray-700 leading-relaxed">
          {itemLabel && (
            <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 font-semibold text-gray-900">
              {itemLabel}
            </div>
          )}
          <p>
            Apakah Anda yakin kasus ini <strong>benar-benar sudah selesai (Solved)</strong>?
          </p>
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900">
            <strong>Perhatian:</strong> Tindakan ini <strong>tidak dapat dibatalkan</strong>. Setelah berstatus <strong>Solved</strong>, status tidak dapat dikembalikan ke <strong>In Progress</strong> maupun <strong>Pending</strong>, dan balasan/transfer akan terkunci. Mohon periksa kembali sebelum melanjutkan.
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50/70 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            Periksa Kembali
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {loading ? 'Memproses...' : 'Ya, Tandai Solved'}
          </button>
        </div>
      </div>
    </div>
  );
}
