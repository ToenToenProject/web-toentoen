"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Link2, Users, Store, UserCheck, X, CheckCircle2, Ban, ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Loader2 } from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";

interface RecruitedOwnerItem {
  accountId: string;
  name: string;
  email: string | null;
  phone: string | null;
  registeredAt: string | null;
  stores: Array<{ businessId: string; businessName: string; status: string }>;
}

interface RecruitedCustomerItem {
  accountId: string;
  name: string;
  phone: string | null;
  registeredAt: string | null;
}

interface ReferralRecruitsData {
  code: string;
  ownersCount: number;
  customersCount: number;
  owners: RecruitedOwnerItem[];
  customers: RecruitedCustomerItem[];
}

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
  const [rotating, setRotating] = useState(false);
  const [rotateNotice, setRotateNotice] = useState<string | null>(null);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [recruitsByCode, setRecruitsByCode] = useState<Record<string, ReferralRecruitsData>>({});
  const [loadingRecruitsCode, setLoadingRecruitsCode] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const loadCodes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/proxy/sales/referral-codes", {
        credentials: "include",
        headers: getHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.data)) {
        setItems(json.data);
      }
    } catch {
      setErrorMsg("Failed to load referral codes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setPage(1);
      loadCodes();
    }
  }, [open, loadCodes]);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedItems = items.slice(startIdx, startIdx + pageSize);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/proxy/sales/referral-codes", {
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
        throw new Error(json.message || "Failed to create referral code.");
      }
      setCode("");
      setLinkedSalesId("");
      setDescription("");
      await loadCodes();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to create referral code.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: ReferralCodeSummary) => {
    if (item.source !== "CUSTOM") return;
    setSaving(true);
    try {
      await fetch(`/api/proxy/sales/referral-codes/${encodeURIComponent(item.id)}`, {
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
      await fetch(`/api/proxy/sales/referral-codes/${encodeURIComponent(item.id)}`, {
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

  const handleRotateMyCode = async () => {
    setRotating(true);
    setErrorMsg(null);
    setRotateNotice(null);
    try {
      const res = await fetch("/api/proxy/sales/my-referral/rotate", {
        method: "POST",
        credentials: "include",
        headers: getHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Failed to rotate referral code.");
      }
      const prev = json.data?.previousCode;
      const next = json.data?.referralCode;
      setRotateNotice(
        prev
          ? `Your referral code is now ${next}. Previous code (${prev}) is archived and remains tracked.`
          : `Your new referral code is ${next}.`
      );
      await loadCodes();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to rotate referral code.");
    } finally {
      setRotating(false);
    }
  };

  const handleToggleRecruits = async (codeStr: string) => {
    if (expandedCode === codeStr) {
      setExpandedCode(null);
      return;
    }
    setExpandedCode(codeStr);
    if (recruitsByCode[codeStr]) return;

    setLoadingRecruitsCode(codeStr);
    try {
      const res = await fetch(
        `/api/proxy/sales/referral-codes/${encodeURIComponent(codeStr)}/recruits`,
        {
          credentials: "include",
          headers: getHeaders(),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) {
        setRecruitsByCode((prev) => ({ ...prev, [codeStr]: json.data }));
      }
    } finally {
      setLoadingRecruitsCode(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Custom Referral Codes &amp; Recruitment Tracking</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Create custom codes (e.g., jalurlangit), link them to a Sales rep, and track recruited Owners &amp; Customers.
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
                <label className="block text-xs font-semibold text-gray-700 mb-1">Custom Referral Code</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g., jalurlangit"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white"
                />
              </div>

              <CustomSelect
                label="Link to Sales Rep (Optional)"
                size="sm"
                value={linkedSalesId}
                onChange={setLinkedSalesId}
                options={[
                  { value: "", label: "Unlinked (Personal)" },
                  ...salesReps.map((s) => ({
                    value: s.id,
                    label: s.name,
                    description: s.workerId,
                  })),
                ]}
              />

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Description (Optional)</label>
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
                Create Referral Code
              </button>
            </div>
          </form>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                Codes &amp; Tracking ({items.length})
              </h4>
              <button
                type="button"
                disabled={rotating}
                onClick={handleRotateMyCode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-[#007A74] text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                title="Generate a new personal referral code while keeping your old code archived & tracked"
              >
                <RefreshCw className={`w-3 h-3 ${rotating ? "animate-spin" : ""}`} />
                <span>{rotating ? "Rotating..." : "Rotate My Code"}</span>
              </button>
            </div>
            {rotateNotice && (
              <div className="mb-3 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-800 font-medium">
                {rotateNotice}
              </div>
            )}
            {loading ? (
              <div className="text-xs text-gray-400 py-8 text-center border border-gray-200 rounded-xl">
                Loading referral data...
              </div>
            ) : items.length === 0 ? (
              <div className="text-xs text-gray-400 py-8 text-center border border-gray-200 rounded-xl">
                No referral codes found.
              </div>
            ) : (
              <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50/80 border-b border-gray-200 text-[10.5px] font-bold uppercase tracking-wider text-gray-500">
                        <th className="px-4 py-2.5">Code</th>
                        <th className="px-4 py-2.5">Owner &amp; Description</th>
                        <th className="px-4 py-2.5">Recruits</th>
                        <th className="px-4 py-2.5 text-right">Linked Sales &amp; Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {pagedItems.map((item) => {
                        const isExpanded = expandedCode === item.code;
                        const recruits = recruitsByCode[item.code];
                        const isLoadingRecruits = loadingRecruitsCode === item.code;
                        return (
                          <React.Fragment key={`${item.source}-${item.id}`}>
                            <tr className="hover:bg-gray-50/60 transition-colors">
                              <td className="px-4 py-3 align-middle whitespace-nowrap">
                                <div className="flex flex-col items-start gap-1">
                                  <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold font-mono">
                                    {item.code}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <span
                                      className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                                        item.source === "CUSTOM"
                                          ? "bg-indigo-50 text-indigo-700 border border-indigo-200/70"
                                          : "bg-gray-100 text-gray-600 border border-gray-200/80"
                                      }`}
                                    >
                                      {item.source === "CUSTOM" ? "Custom" : "Account"}
                                    </span>
                                    {!item.isActive && (
                                      <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
                                        Archived
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-3 align-middle">
                                <div className="font-semibold text-gray-800 leading-snug">
                                  {item.ownerName || "-"}
                                </div>
                                {item.description && (
                                  <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                                    {item.description}
                                  </p>
                                )}
                              </td>

                              <td className="px-4 py-3 align-middle whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleRecruits(item.code)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                                    isExpanded
                                      ? "border-[#00A896] bg-teal-50 text-[#007A74]"
                                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                                  }`}
                                >
                                  <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                                  <span>{item.ownersCount} Owner</span>
                                  <span className="text-gray-300">·</span>
                                  <Users className="w-3.5 h-3.5 text-purple-600" />
                                  <span>{item.customersCount}</span>
                                  <span className="text-gray-300">·</span>
                                  <Store className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>{item.merchantsCount}</span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 text-gray-400 transition-transform ${
                                      isExpanded ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                              </td>

                              <td className="px-4 py-3 align-middle whitespace-nowrap text-right">
                                {item.source === "CUSTOM" ? (
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <div className="inline-flex items-center gap-1.5 text-left">
                                      <Link2 className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                      <CustomSelect
                                        size="xs"
                                        align="right"
                                        disabled={saving}
                                        className="min-w-[155px]"
                                        value={item.linkedSalesId || ""}
                                        onChange={(val) => handleLinkSales(item, val)}
                                        options={[
                                          { value: "", label: "Unlinked (No Sales)" },
                                          ...salesReps.map((s) => ({
                                            value: s.id,
                                            label: s.name,
                                            description: s.workerId,
                                          })),
                                        ]}
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleToggleActive(item)}
                                      title={
                                        item.isActive
                                          ? "Deactivate for new signups (existing recruits stay tracked)"
                                          : "Activate"
                                      }
                                      className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
                                    >
                                      {item.isActive ? (
                                        <Ban className="w-3.5 h-3.5 text-amber-600" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                      )}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-gray-400 italic">
                                    Bound to account
                                  </span>
                                )}
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr>
                                <td colSpan={4} className="px-4 py-3 bg-slate-50/70 border-t border-gray-100">
                                  <div className="space-y-2.5">
                                    {isLoadingRecruits ? (
                                      <div className="flex items-center gap-2 text-xs text-gray-500 py-1.5">
                                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00A896]" />
                                        <span>Loading recruited accounts...</span>
                                      </div>
                                    ) : !recruits || (recruits.owners.length === 0 && recruits.customers.length === 0) ? (
                                      <p className="text-xs text-gray-400 py-1">
                                        No accounts have registered using this code yet.
                                      </p>
                                    ) : (
                                      <>
                                        {recruits.owners.length > 0 && (
                                          <div className="space-y-1.5">
                                            <p className="text-[10.5px] font-bold uppercase tracking-wider text-gray-500">
                                              Recruited Owners ({recruits.owners.length})
                                            </p>
                                            <div className="space-y-1.5">
                                              {recruits.owners.map((owner) => (
                                                <div
                                                  key={owner.accountId}
                                                  className="rounded-lg bg-white border border-gray-200/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                                                >
                                                  <div>
                                                    <span className="font-semibold text-gray-900">{owner.name}</span>
                                                    <span className="text-[11px] text-gray-500 ml-2">
                                                      {owner.phone || owner.email || owner.accountId}
                                                    </span>
                                                  </div>
                                                  <div className="flex items-center gap-1.5 flex-wrap">
                                                    {owner.stores.length > 0 ? (
                                                      owner.stores.map((st) => (
                                                        <span
                                                          key={st.businessId}
                                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10.5px] font-semibold"
                                                        >
                                                          <Store className="w-3 h-3" />
                                                          {st.businessName}
                                                        </span>
                                                      ))
                                                    ) : (
                                                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200/70 text-[10.5px] font-medium">
                                                        Registered · No store yet
                                                      </span>
                                                    )}
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        )}

                                        {recruits.customers.length > 0 && (
                                          <div className="space-y-1">
                                            <p className="text-[10.5px] font-bold uppercase tracking-wider text-gray-500">
                                              Recruited Customers ({recruits.customers.length})
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                              {recruits.customers.map((cust) => (
                                                <span
                                                  key={cust.accountId}
                                                  className="px-2 py-1 rounded-md bg-white border border-gray-200/80 text-[11px] text-gray-700"
                                                >
                                                  <span className="font-semibold">{cust.name}</span>
                                                  {cust.phone ? (
                                                    <span className="text-gray-400 ml-1">({cust.phone})</span>
                                                  ) : null}
                                                </span>
                                              ))}
                                            </div>
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-4 py-2.5 bg-gray-50/70 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                  <div className="flex items-center gap-2">
                    <span>
                      Showing <span className="font-semibold text-gray-800">{startIdx + 1}</span>–
                      <span className="font-semibold text-gray-800">
                        {Math.min(startIdx + pageSize, totalItems)}
                      </span>{" "}
                      of <span className="font-semibold text-gray-800">{totalItems}</span>
                    </span>
                    <span className="text-gray-300">|</span>
                    <label className="inline-flex items-center gap-1.5">
                      <span className="text-gray-500">Rows:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        className="border border-gray-200 rounded-md bg-white px-1.5 py-0.5 text-xs font-semibold text-gray-700 cursor-pointer"
                      >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <span className="px-2 text-[11px] font-semibold text-gray-700">
                      Page {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
