"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Link2, Users, Store, UserCheck, X, CheckCircle2, Ban } from "lucide-react";

export interface ReferralCodeSummary {
  id: string;
  source: "CUSTOM" | "USER";
  code: string;
  ownerUserId?: string | null;
  ownerName?: string | null;
  linkedSalesId?: string | null;
  linkedSalesName?: string | null;
  description?: string | null;
  isActive: boolean;
  ownersCount: number;
  customersCount: number;
  merchantsCount: number;
}

interface SalesRepOption {
  id: string;
  name: string;
  workerId?: string;
}

interface ReferralCodesModalProps {
  open: boolean;
  onClose: () => void;
  salesReps?: SalesRepOption[];
}

function getHeaders(): Record<string, string> {
  if (typeof window === "undefined") return { "Content-Type": "application/json" };
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const ReferralCodesModal: React.FC<ReferralCodesModalProps> = ({
  open,
  onClose,
  salesReps = [],
}) => {
  const [items, setItems] = useState<ReferralCodeSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [linkedSalesId, setLinkedSalesId] = useState("");
  const [description, setDescription] = useState("");

  const loadCodes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/sales/referral-codes", {
        credentials: "include",
        headers: getHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.data)) {
        setItems(json.data);
      }
    } catch {
      setErrorMsg("Gagal memuat daftar kode referral.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) loadCodes();
  }, [open, loadCodes]);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/sales/referral-codes", {
        method: "POST",
        credentials: "include",
        headers: getHeaders(),
        body: JSON.stringify({
          code: code.trim(),
          linkedSalesId: linkedSalesId || undefined,
          description: description.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Gagal membuat kode referral.");
      }
      setCode("");
      setLinkedSalesId("");
      setDescription("");
      await loadCodes();
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal membuat kode referral.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: ReferralCodeSummary) => {
    if (item.source !== "CUSTOM") return;
    setSaving(true);
    try {
      await fetch(`/api/v1/sales/referral-codes/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: getHeaders(),
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await loadCodes();
    } finally {
      setSaving(false);
    }
  };

  const handleLinkSales = async (item: ReferralCodeSummary, newSalesId: string) => {
    if (item.source !== "CUSTOM") return;
    setSaving(true);
    try {
      await fetch(`/api/v1/sales/referral-codes/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: getHeaders(),
        body: JSON.stringify({ linkedSalesId: newSalesId || null }),
      });
      await loadCodes();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Kode Referral Custom & Tracking Rekrutmen</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Buat kode bebas (mis. jalurlangit), link ke Sales, dan pantau jumlah Owner & Customer yang direkrut.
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
                <label className="block text-xs font-semibold text-gray-700 mb-1">Kode Referral Bebas</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Contoh: jalurlangit"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Link ke Sales (Opsional)</label>
                <select
                  value={linkedSalesId}
                  onChange={(e) => setLinkedSalesId(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-xs bg-white"
                >
                  <option value="">Tanpa Link Sales (Milik Pribadi/Executive)</option>
                  {salesReps.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.workerId ? `(${s.workerId})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Keterangan (Opsional)</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Promo / CEO / Event..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                />
              </div>
            </div>

            {errorMsg && <p className="text-xs text-red-600 font-medium">{errorMsg}</p>}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || code.trim().length < 3}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00A896] hover:bg-[#008f80] text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Buat Kode Referral
              </button>
            </div>
          </form>

          <div>
            <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">
              Daftar Kode & Tracking ({items.length})
            </h4>
            {loading ? (
              <div className="text-xs text-gray-400 py-6 text-center">Memuat data referral...</div>
            ) : (
              <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                {items.map((item) => (
                  <div key={`${item.source}-${item.id}`} className="px-4 py-3 bg-white flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold font-mono">
                          {item.code}
                        </span>
                        <span className="text-xs font-semibold text-gray-800">{item.ownerName || "-"}</span>
                        {!item.isActive && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-600">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      {item.description && <p className="text-[11px] text-gray-500 mt-0.5">{item.description}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold">
                        <UserCheck className="w-3.5 h-3.5" />
                        {item.ownersCount} Owner
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-50 text-purple-700 font-semibold">
                        <Users className="w-3.5 h-3.5" />
                        {item.customersCount} Customer
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
                        <Store className="w-3.5 h-3.5" />
                        {item.merchantsCount} Merchant
                      </span>

                      {item.source === "CUSTOM" && (
                        <>
                          <div className="inline-flex items-center gap-1">
                            <Link2 className="w-3.5 h-3.5 text-gray-400" />
                            <select
                              disabled={saving}
                              value={item.linkedSalesId || ""}
                              onChange={(e) => handleLinkSales(item, e.target.value)}
                              className="border border-gray-200 rounded-md px-2 py-1 text-[11px] bg-white"
                            >
                              <option value="">Link ke Sales...</option>
                              {salesReps.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleToggleActive(item)}
                            title={item.isActive ? "Nonaktifkan" : "Aktifkan"}
                            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
                          >
                            {item.isActive ? <Ban className="w-3.5 h-3.5 text-amber-600" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                          </button>
                        </>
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
