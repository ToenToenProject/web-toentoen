"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Link2,
  Users,
  Store,
  UserCheck,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Loader2,
  Trash2,
  Lock,
  Copy,
  Check,
  Tag,
  UserSquare2,
} from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useAuth } from "@/context/AuthContext";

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
  isArchivedPersonal?: boolean;
  canDelete?: boolean;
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

type ModalTab = "custom" | "staff";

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
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ModalTab>("custom");
  const [items, setItems] = useState<ReferralCodeSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [linkedSalesId, setLinkedSalesId] = useState("");
  const [description, setDescription] = useState("");

  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [rotateNotice, setRotateNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
      if (!res.ok || json.success === false) {
        setErrorMsg(json.message || `Failed to load referral codes (${res.status}).`);
        return;
      }
      if (Array.isArray(json.data)) {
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
      setConfirmRotateOpen(false);
      setConfirmDeleteId(null);
      setRotateNotice(null);
      loadCodes();
    }
  }, [open, loadCodes]);

  const customItems = useMemo(
    () => items.filter((i) => i.source === "CUSTOM" && !i.isArchivedPersonal),
    [items]
  );

  const staffItems = useMemo(
    () => items.filter((i) => i.source === "USER" || i.isArchivedPersonal),
    [items]
  );

  const myPersonalItem = useMemo(() => {
    if (!user?.id) return null;
    return items.find((i) => i.source === "USER" && i.ownerUserId === user.id) || null;
  }, [items, user?.id]);

  const activeList = activeTab === "custom" ? customItems : staffItems;
  const totalItems = activeList.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedItems = activeList.slice(startIdx, startIdx + pageSize);

  if (!open) return null;

  const handleSwitchTab = (next: ModalTab) => {
    setActiveTab(next);
    setPage(1);
    setExpandedCode(null);
    setConfirmDeleteId(null);
    setConfirmRotateOpen(false);
    setErrorMsg(null);
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(text);
      setTimeout(() => setCopiedCode((prev) => (prev === text ? null : prev)), 1500);
    } catch {}
  };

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
      setPage(1);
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
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/proxy/sales/referral-codes/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: getHeaders(),
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Failed to update referral status.");
      }
      await loadCodes();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update referral status.");
    } finally {
      setSaving(false);
    }
  };

  const handleLinkSales = async (item: ReferralCodeSummary, newSalesId: string) => {
    if (item.source !== "CUSTOM") return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/proxy/sales/referral-codes/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        credentials: "include",
        headers: getHeaders(),
        body: JSON.stringify({ linkedSalesId: newSalesId || null }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Failed to update linked sales.");
      }
      await loadCodes();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update linked sales.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ReferralCodeSummary) => {
    setDeletingId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/proxy/sales/referral-codes/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
        credentials: "include",
        headers: getHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Failed to delete referral code.");
      }
      setConfirmDeleteId(null);
      await loadCodes();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete referral code.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmRotate = async () => {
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
      const archived = Boolean(json.data?.archived);
      setConfirmRotateOpen(false);
      if (next && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("sales:referral-rotated", { detail: next }));
      }
      setRotateNotice(
        prev
          ? archived
            ? `Your personal code is now ${next}. Previous code (${prev}) had recruits and was archived safely.`
            : `Your personal code is now ${next}. Unused previous code (${prev}) was replaced cleanly.`
          : `Your new personal code is ${next}.`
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

  const myPersonalUsage = myPersonalItem
    ? myPersonalItem.ownersCount + myPersonalItem.customersCount + myPersonalItem.merchantsCount
    : 0;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Referral Codes &amp; Recruitment Tracking
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Manage custom campaign codes and staff personal referral codes separately.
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

        {/* Tab Bar */}
        <div className="px-5 pt-3 border-b border-gray-200 bg-gray-50/50 flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchTab("custom")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer -mb-px ${
              activeTab === "custom"
                ? "border-[#00A896] text-[#007A74] bg-white rounded-t-lg"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Custom Codes</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10.5px] font-bold ${
                activeTab === "custom"
                  ? "bg-teal-50 text-[#007A74]"
                  : "bg-gray-200/70 text-gray-600"
              }`}
            >
              {customItems.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTab("staff")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer -mb-px ${
              activeTab === "staff"
                ? "border-[#00A896] text-[#007A74] bg-white rounded-t-lg"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <UserSquare2 className="w-3.5 h-3.5" />
            <span>Staff Account Codes</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10.5px] font-bold ${
                activeTab === "staff"
                  ? "bg-teal-50 text-[#007A74]"
                  : "bg-gray-200/70 text-gray-600"
              }`}
            >
              {staffItems.length}
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Tab 1 Top: Create Custom Code Form */}
          {activeTab === "custom" && (
            <form
              onSubmit={handleCreate}
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Custom Referral Code
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g., jalurlangit"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#00A896]"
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
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Promo / CEO / Event..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none focus:border-[#00A896]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-gray-500">
                  Unused codes can be deleted cleanly. Codes with recruits are protected and can only be deactivated.
                </p>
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
          )}

          {/* Tab 2 Top: My Personal Code Banner + Confirmed Rotate */}
          {activeTab === "staff" && (
            <div className="bg-teal-50/50 border border-teal-200/80 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-semibold text-gray-700">My Personal Code:</span>
                  {myPersonalItem ? (
                    <>
                      <span className="px-2.5 py-1 rounded-md bg-white border border-teal-300 text-teal-800 text-xs font-bold font-mono">
                        {myPersonalItem.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(myPersonalItem.code)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[11px] font-semibold text-gray-700 cursor-pointer"
                      >
                        {copiedCode === myPersonalItem.code ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-gray-500" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-gray-500 italic">Not assigned yet</span>
                  )}
                </div>

                {!confirmRotateOpen && (
                  <button
                    type="button"
                    disabled={rotating}
                    onClick={() => setConfirmRotateOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-300 bg-white hover:bg-teal-50 text-[#007A74] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Rotate My Code</span>
                  </button>
                )}
              </div>

              {confirmRotateOpen && (
                <div className="rounded-lg bg-white border border-amber-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <p className="text-gray-700">
                    {myPersonalItem ? (
                      myPersonalUsage > 0 ? (
                        <>
                          Generate a new code? Current code{" "}
                          <span className="font-mono font-bold text-gray-900">{myPersonalItem.code}</span>{" "}
                          has <span className="font-semibold">{myPersonalUsage}</span> recruit(s) and will be{" "}
                          <span className="font-semibold text-amber-700">archived as inactive</span> so tracking stays intact.
                        </>
                      ) : (
                        <>
                          Generate a new code? Current code{" "}
                          <span className="font-mono font-bold text-gray-900">{myPersonalItem.code}</span>{" "}
                          has <span className="font-semibold">0 recruits</span> and will be{" "}
                          <span className="font-semibold text-teal-700">replaced cleanly</span> without leaving an archive.
                        </>
                      )
                    ) : (
                      <>Generate a new personal referral code for your account?</>
                    )}
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={rotating}
                      onClick={() => setConfirmRotateOpen(false)}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={rotating}
                      onClick={handleConfirmRotate}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {rotating && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Confirm Rotate</span>
                    </button>
                  </div>
                </div>
              )}

              {rotateNotice && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 font-medium">
                  {rotateNotice}
                </div>
              )}
            </div>
          )}

          {/* Table */}
          {loading ? (
            <div className="text-xs text-gray-400 py-8 text-center border border-gray-200 rounded-xl">
              Loading referral data...
            </div>
          ) : activeList.length === 0 ? (
            <div className="text-xs text-gray-400 py-8 text-center border border-gray-200 rounded-xl">
              {activeTab === "custom"
                ? "No custom referral codes yet. Create one using the form above."
                : "No staff account referral codes found."}
            </div>
          ) : (
            <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50/80 border-b border-gray-200 text-[10.5px] font-bold uppercase tracking-wider text-gray-500">
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">
                        {activeTab === "custom" ? "Creator & Description" : "Staff Member"}
                      </th>
                      <th className="px-4 py-2.5">Recruits</th>
                      <th className="px-4 py-2.5 text-right">
                        {activeTab === "custom" ? "Sales Link & Controls" : "Status"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {pagedItems.map((item) => {
                      const isExpanded = expandedCode === item.code;
                      const recruits = recruitsByCode[item.code];
                      const isLoadingRecruits = loadingRecruitsCode === item.code;
                      const totalUsage =
                        item.ownersCount + item.customersCount + item.merchantsCount;
                      const canSafeDelete =
                        item.source === "CUSTOM" &&
                        (item.canDelete ?? totalUsage === 0);
                      const isConfirmingDelete = confirmDeleteId === item.id;
                      const isDeleting = deletingId === item.id;

                      return (
                        <React.Fragment key={`${item.source}-${item.id}`}>
                          <tr className="hover:bg-gray-50/60 transition-colors">
                            {/* Code */}
                            <td className="px-4 py-3 align-middle whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold font-mono">
                                  {item.code}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(item.code)}
                                  title="Copy code"
                                  className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                                >
                                  {copiedCode === item.code ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            </td>

                            {/* Owner & Description */}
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

                            {/* Recruits */}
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

                            {/* Controls / Status */}
                            <td className="px-4 py-3 align-middle whitespace-nowrap text-right">
                              {activeTab === "custom" ? (
                                isConfirmingDelete && canSafeDelete ? (
                                  <div className="inline-flex items-center justify-end gap-2 bg-red-50/80 border border-red-200/80 rounded-lg px-2.5 py-1">
                                    <span className="text-[11px] font-medium text-red-700">
                                      Delete{" "}
                                      <span className="font-mono font-bold">{item.code}</span>?
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isDeleting}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2 py-0.5 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-[11px] text-gray-600 font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isDeleting}
                                      onClick={() => handleDelete(item)}
                                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      {isDeleting ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Trash2 className="w-3 h-3" />
                                      )}
                                      <span>Delete</span>
                                    </button>
                                  </div>
                                ) : (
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
                                          ? "Click to deactivate (blocks new signups, preserves existing recruits)"
                                          : "Click to reactivate for new signups"
                                      }
                                      className={`px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                                        item.isActive
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70"
                                          : "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100/70"
                                      }`}
                                    >
                                      {item.isActive ? "Active" : "Inactive"}
                                    </button>

                                    {canSafeDelete ? (
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => setConfirmDeleteId(item.id)}
                                        title="Delete unused referral code (0 recruits)"
                                        className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    ) : (
                                      <span
                                        title="Protected: this code has existing recruits and cannot be deleted. Use Active/Inactive instead."
                                        className="inline-flex items-center justify-center p-1.5 rounded-lg border border-gray-100 bg-gray-50 text-gray-400 cursor-help"
                                      >
                                        <Lock className="w-3.5 h-3.5" />
                                      </span>
                                    )}
                                  </div>
                                )
                              ) : (
                                <div className="inline-flex items-center justify-end gap-2">
                                  {item.isArchivedPersonal ? (
                                    isConfirmingDelete && canSafeDelete ? (
                                      <div className="inline-flex items-center gap-2 bg-red-50/80 border border-red-200/80 rounded-lg px-2.5 py-1">
                                        <span className="text-[11px] font-medium text-red-700">
                                          Remove{" "}
                                          <span className="font-mono font-bold">{item.code}</span>?
                                        </span>
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => setConfirmDeleteId(null)}
                                          className="px-2 py-0.5 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-[11px] text-gray-600 font-semibold cursor-pointer disabled:opacity-50"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => handleDelete(item)}
                                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                        >
                                          {isDeleting ? (
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                          ) : (
                                            <Trash2 className="w-3 h-3" />
                                          )}
                                          <span>Remove</span>
                                        </button>
                                      </div>
                                    ) : (
                                      <>
                                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200/80 text-[11px] font-semibold">
                                          Archived
                                        </span>
                                        {canSafeDelete && (
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(item.id)}
                                            title="Remove unused archived code (0 recruits)"
                                            className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </>
                                    )
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold">
                                      Active
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr>
                              <td
                                colSpan={4}
                                className="px-4 py-3 bg-slate-50/70 border-t border-gray-100"
                              >
                                <div className="space-y-2.5">
                                  {isLoadingRecruits ? (
                                    <div className="flex items-center gap-2 text-xs text-gray-500 py-1.5">
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00A896]" />
                                      <span>Loading recruited accounts...</span>
                                    </div>
                                  ) : !recruits ||
                                    (recruits.owners.length === 0 &&
                                      recruits.customers.length === 0) ? (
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
                                                  <span className="font-semibold text-gray-900">
                                                    {owner.name}
                                                  </span>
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
                                                  <span className="text-gray-400 ml-1">
                                                    ({cust.phone})
                                                  </span>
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

              {/* Pagination Footer */}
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
  );
};
