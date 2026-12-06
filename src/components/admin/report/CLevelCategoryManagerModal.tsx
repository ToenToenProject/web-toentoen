"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, X, CheckCircle2, Ban } from "lucide-react";

export interface MasterCategoryItem {
  id: string;
  type: "REPORT" | "SUPPORT_TICKET";
  target_type?: string | null;
  parent_category?: string | null;
  name: string;
  description?: string | null;
  default_priority_flag: "GREEN" | "YELLOW" | "RED";
  is_active: boolean;
}

interface CLevelCategoryManagerModalProps {
  open: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

function getHeaders(): Record<string, string> {
  if (typeof window === "undefined") return { "Content-Type": "application/json" };
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const CLevelCategoryManagerModal: React.FC<CLevelCategoryManagerModalProps> = ({
  open,
  onClose,
  onChanged,
}) => {
  const [items, setItems] = useState<MasterCategoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [type, setType] = useState<"REPORT" | "SUPPORT_TICKET">("REPORT");
  const [targetType, setTargetType] = useState<"business" | "product" | "post" | "review" | "comment">("business");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [defaultFlag, setDefaultFlag] = useState<"GREEN" | "YELLOW" | "RED">("GREEN");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/master-categories?include_inactive=true", {
        credentials: "include",
        headers: getHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.data)) {
        setItems(json.data);
      }
    } catch {
      setErrorMsg("Gagal memuat daftar kategori.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadCategories();
    }
  }, [open, loadCategories]);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/master-categories", {
        method: "POST",
        credentials: "include",
        headers: getHeaders(),
        body: JSON.stringify({
          type,
          ...(type === "REPORT" ? { target_type: targetType } : {}),
          name: name.trim(),
          description: description.trim() || undefined,
          default_priority_flag: defaultFlag,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Gagal menambahkan kategori.");
      }
      setName("");
      setDescription("");
      await loadCategories();
      onChanged?.();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal menambahkan kategori.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: MasterCategoryItem) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/master-categories/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: getHeaders(),
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status kategori.");
      await loadCategories();
      onChanged?.();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/master-categories/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Gagal menonaktifkan kategori.");
      await loadCategories();
      onChanged?.();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Kelola Kategori Report & Support Ticket (C-Level)</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Kategori aktif otomatis tersinkron ke Web Ops dan Aplikasi Mobile.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          <form onSubmit={handleCreate} className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Jenis</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as any)}
                  className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-xs bg-white"
                >
                  <option value="REPORT">Report Moderasi</option>
                  <option value="SUPPORT_TICKET">Support Ticket</option>
                </select>
              </div>

              {type === "REPORT" && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Target Report</label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as any)}
                    className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-xs bg-white"
                  >
                    <option value="business">Business / Merchant</option>
                    <option value="product">Product</option>
                    <option value="post">Social Post</option>
                    <option value="review">Review</option>
                    <option value="comment">Comment</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Default Flag SLA</label>
                <select
                  value={defaultFlag}
                  onChange={(e) => setDefaultFlag(e.target.value as any)}
                  className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-xs bg-white"
                >
                  <option value="GREEN">GREEN (Normal)</option>
                  <option value="YELLOW">YELLOW (Perhatian)</option>
                  <option value="RED">RED (Urgent)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Kategori</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Penipuan Pembayaran QRIS"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Deskripsi (Opsional)</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan singkat kategori..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                />
              </div>
            </div>

            {errorMsg && <p className="text-xs text-red-600 font-medium">{errorMsg}</p>}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00A896] hover:bg-[#008f80] text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Kategori
              </button>
            </div>
          </form>

          <div>
            <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">
              Daftar Kategori Custom ({items.length})
            </h4>
            {loading ? (
              <div className="text-xs text-gray-400 py-6 text-center">Memuat kategori...</div>
            ) : items.length === 0 ? (
              <div className="text-xs text-gray-400 py-6 text-center border border-dashed border-gray-200 rounded-xl">
                Belum ada kategori custom yang ditambahkan oleh C-Level.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                {items.map((item) => (
                  <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-gray-900">{item.name}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                          {item.type}
                        </span>
                        {item.target_type && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                            {item.target_type}
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700">
                          {item.default_priority_flag}
                        </span>
                        {!item.is_active && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-600">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      {item.description && <p className="text-[11px] text-gray-500 mt-0.5">{item.description}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleActive(item)}
                        title={item.is_active ? "Nonaktifkan" : "Aktifkan"}
                        className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 cursor-pointer"
                      >
                        {item.is_active ? <Ban className="w-3.5 h-3.5 text-amber-600" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                      </button>
                      {item.is_active && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDelete(item.id)}
                          title="Hapus / Nonaktifkan"
                          className="p-1.5 rounded-lg border border-gray-200 hover:bg-red-50 text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
