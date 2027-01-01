"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import {
  createStaffAccount,
  listStaffAccounts,
  ManageableStaffRole,
  resetStaffAccountPassword,
  StaffAccountItem,
  toggleStaffAccountStatus,
} from "@/services/staffAccountService";

const ROLE_OPTIONS: Array<{ value: ManageableStaffRole; label: string; badgeClass: string }> = [
  { value: "ADMIN", label: "Staff Admin", badgeClass: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "ADMIN_SPV", label: "Supervisor Admin", badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { value: "SALES", label: "Staff Sales", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "SALES_SPV", label: "Supervisor Sales", badgeClass: "bg-teal-50 text-teal-700 border-teal-200" },
  { value: "CONTENT_CREATOR", label: "Content Creator", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" },
];

interface OneTimeCredentials {
  mode: "created" | "reset";
  name: string;
  email: string;
  password: string;
  workerId: string;
  roleLabel: string;
  referralCode?: string | null;
}

function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;

  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = chars.length; i < length; i++) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function getRoleBadgeClass(role: string): string {
  const found = ROLE_OPTIONS.find((r) => r.value === role);
  if (found) return found.badgeClass;
  return "bg-gray-100 text-gray-700 border-gray-200";
}

interface SelectOption<T extends string> {
  value: T;
  label: string;
  dotClass?: string;
}

function StaffCustomSelect<T extends string>({
  value,
  options,
  onChange,
  fullWidth = false,
  ariaLabel,
}: {
  value: T;
  options: Array<SelectOption<T>>;
  onChange: (value: T) => void;
  fullWidth?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const selected = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={ref} className={`relative ${fullWidth ? "w-full" : ""}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all cursor-pointer ${
          fullWidth ? "w-full" : "min-w-[144px]"
        } ${
          open
            ? "border-[#00A896] bg-teal-50/40 text-gray-900 ring-2 ring-[#00A896]/15"
            : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          {selected?.dotClass && (
            <span className={`w-2 h-2 rounded-full shrink-0 ${selected.dotClass}`} />
          )}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#00A896]" : "text-gray-400"
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute left-0 mt-1.5 rounded-xl border border-gray-200/90 bg-white shadow-xl py-1.5 z-50 animate-in fade-in duration-100 ${
            fullWidth ? "w-full" : "min-w-[190px]"
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "bg-teal-50/80 text-[#007A74] font-semibold"
                    : "text-gray-700 hover:bg-gray-50 font-medium"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {opt.dotClass && (
                    <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dotClass}`} />
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-[#00A896] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const CmoStaffAccountsView: React.FC = () => {
  const [accounts, setAccounts] = useState<StaffAccountItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRole, setFormRole] = useState<ManageableStaffRole>("ADMIN");
  const [formPhone, setFormPhone] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset Password Modal State
  const [resetTarget, setResetTarget] = useState<StaffAccountItem | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(true);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  // One-Time Credentials Modal State
  const [oneTimeCreds, setOneTimeCreds] = useState<OneTimeCredentials | null>(null);
  const [hasConfirmedCopy, setHasConfirmedCopy] = useState(false);
  const [copiedField, setCopiedField] = useState<"email" | "password" | "all" | null>(null);

  // Action feedback
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  const fetchAccounts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listStaffAccounts();
      setAccounts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load staff accounts.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (roleFilter !== "ALL" && acc.role !== roleFilter) return false;
      if (statusFilter === "ACTIVE" && !acc.isActive) return false;
      if (statusFilter === "INACTIVE" && acc.isActive) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        (acc.email || "").toLowerCase().includes(q) ||
        acc.workerId.toLowerCase().includes(q) ||
        (acc.roleLabel || "").toLowerCase().includes(q)
      );
    });
  }, [accounts, searchQuery, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / pageSize));
  const paginatedAccounts = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredAccounts.slice(start, start + pageSize);
  }, [filteredAccounts, page, totalPages]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, roleFilter, statusFilter]);

  const openCreateModal = () => {
    setFormName("");
    setFormEmail("");
    setFormRole("ADMIN");
    setFormPhone("");
    setFormPassword(generateStrongPassword());
    setShowPassword(true);
    setCreateError(null);
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!formName.trim() || !formEmail.trim() || formPassword.length < 6) {
      setCreateError("Please fill in full name, valid email, and password (min. 6 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createStaffAccount({
        name: formName.trim(),
        email: formEmail.trim(),
        password: formPassword,
        role: formRole,
        phone: formPhone.trim() || undefined,
      });

      setIsCreateOpen(false);
      setHasConfirmedCopy(false);
      setCopiedField(null);
      setOneTimeCreds({
        mode: "created",
        name: created.name,
        email: created.email || formEmail.trim(),
        password: formPassword,
        workerId: created.workerId,
        roleLabel: created.roleLabel || created.role,
        referralCode: created.referralCode,
      });
      await fetchAccounts();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openResetModal = (acc: StaffAccountItem) => {
    setResetTarget(acc);
    setResetPasswordInput(generateStrongPassword());
    setShowResetPassword(true);
    setResetError(null);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPasswordInput.length < 6) {
      setResetError("New password must be at least 6 characters.");
      return;
    }

    setIsResetting(true);
    setResetError(null);
    try {
      await resetStaffAccountPassword(resetTarget.id, resetPasswordInput);
      const target = resetTarget;
      setResetTarget(null);
      setHasConfirmedCopy(false);
      setCopiedField(null);
      setOneTimeCreds({
        mode: "reset",
        name: target.name,
        email: target.email || target.workerId,
        password: resetPasswordInput,
        workerId: target.workerId,
        roleLabel: target.roleLabel || target.role,
        referralCode: target.referralCode,
      });
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setIsResetting(false);
    }
  };

  const handleToggleStatus = async (acc: StaffAccountItem) => {
    setTogglingUserId(acc.id);
    try {
      const updated = await toggleStaffAccountStatus(acc.id, !acc.isActive);
      setAccounts((prev) =>
        prev.map((item) => (item.id === acc.id ? { ...item, isActive: updated.isActive } : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account status.");
    } finally {
      setTogglingUserId(null);
    }
  };

  const handleCopy = async (field: "email" | "password" | "all", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const manageableCount = useMemo(
    () => accounts.filter((a) => ROLE_OPTIONS.some((r) => r.value === a.role)).length,
    [accounts]
  );
  const activeCount = useMemo(
    () => accounts.filter((a) => a.isActive && ROLE_OPTIONS.some((r) => r.value === a.role)).length,
    [accounts]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Staff Account Management</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Create and manage Admin, Sales, and Social Media staff accounts independently.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAccounts}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#008f7f] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Staff Account
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-[11px] font-medium text-gray-500">Total Staff Accounts</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{manageableCount}</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-[11px] font-medium text-gray-500">Active Staff</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{activeCount}</div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-[11px] font-medium text-gray-500">Inactive / Suspended</div>
          <div className="text-2xl font-bold text-gray-600 mt-1">
            {Math.max(0, manageableCount - activeCount)}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters & Table */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-xs">
        <div className="p-4 border-b border-gray-100 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, or worker ID..."
              className="w-full rounded-lg border border-gray-200 pl-9 pr-3 py-2 text-xs text-gray-800 placeholder:text-gray-400 focus:border-[#00A896] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <StaffCustomSelect
              ariaLabel="Filter by role"
              value={roleFilter}
              onChange={(val) => setRoleFilter(val)}
              options={[
                { value: "ALL", label: "All Roles", dotClass: "bg-slate-400" },
                { value: "ADMIN", label: "Staff Admin", dotClass: "bg-sky-500" },
                { value: "ADMIN_SPV", label: "Supervisor Admin", dotClass: "bg-indigo-500" },
                { value: "SALES", label: "Staff Sales", dotClass: "bg-emerald-500" },
                { value: "SALES_SPV", label: "Supervisor Sales", dotClass: "bg-teal-500" },
                { value: "CONTENT_CREATOR", label: "Content Creator", dotClass: "bg-amber-500" },
              ]}
            />

            <StaffCustomSelect
              ariaLabel="Filter by status"
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as "ALL" | "ACTIVE" | "INACTIVE")}
              options={[
                { value: "ALL", label: "All Statuses", dotClass: "bg-slate-400" },
                { value: "ACTIVE", label: "Active", dotClass: "bg-emerald-500" },
                { value: "INACTIVE", label: "Inactive", dotClass: "bg-gray-400" },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Referral</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#00A896]" />
                    Loading staff accounts...
                  </td>
                </tr>
              ) : paginatedAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                    No staff accounts match your filters.
                  </td>
                </tr>
              ) : (
                paginatedAccounts.map((acc) => {
                  const isProtectedCLevel = ["C_LEVEL", "CEO", "COO", "CMO"].includes(
                    (acc.role || "").toUpperCase()
                  );
                  return (
                    <tr key={acc.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-gray-900">{acc.name}</div>
                        <div className="text-[11px] text-gray-400 font-mono">{acc.workerId}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{acc.email || "-"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRoleBadgeClass(
                            acc.role
                          )}`}
                        >
                          {acc.roleLabel || acc.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-gray-700">
                        {acc.referralCode || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            acc.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {acc.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openResetModal(acc)}
                            className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                            title="Reset Password"
                          >
                            <KeyRound className="w-3 h-3" />
                            Reset Password
                          </button>
                          {!isProtectedCLevel && (
                            <button
                              type="button"
                              disabled={togglingUserId === acc.id}
                              onClick={() => handleToggleStatus(acc)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                acc.isActive
                                  ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              }`}
                            >
                              {acc.isActive ? (
                                <>
                                  <UserX className="w-3 h-3" />
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3 h-3" />
                                  Activate
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredAccounts.length > pageSize && (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>
              Showing {(page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, filteredAccounts.length)} of {filteredAccounts.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-gray-200 px-2.5 py-1 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span className="px-2 font-medium text-gray-700">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-md border border-gray-200 px-2.5 py-1 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Staff Account Modal */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => !isSubmitting && setIsCreateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Create Staff Account</h2>
                  <p className="text-[11px] text-gray-500">
                    Worker ID & Sales referral code are generated automatically.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSubmitting && setIsCreateOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              {createError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Budi Santoso"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-900 focus:border-[#00A896] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="e.g. budi@toentoen.com"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-900 focus:border-[#00A896] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Role <span className="text-red-500">*</span>
                  </label>
                  <StaffCustomSelect
                    fullWidth
                    ariaLabel="Select staff role"
                    value={formRole}
                    onChange={(val) => setFormRole(val as ManageableStaffRole)}
                    options={[
                      { value: "ADMIN", label: "Staff Admin", dotClass: "bg-sky-500" },
                      { value: "ADMIN_SPV", label: "Supervisor Admin", dotClass: "bg-indigo-500" },
                      { value: "SALES", label: "Staff Sales", dotClass: "bg-emerald-500" },
                      { value: "SALES_SPV", label: "Supervisor Sales", dotClass: "bg-teal-500" },
                      { value: "CONTENT_CREATOR", label: "Content Creator", dotClass: "bg-amber-500" },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="e.g. 08123456789"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-900 focus:border-[#00A896] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-gray-700">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setFormPassword(generateStrongPassword());
                      setShowPassword(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00A896] hover:text-[#007A74] cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Generate Random Password
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-gray-200 pl-3 pr-9 py-2 text-xs font-mono text-gray-900 focus:border-[#00A896] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008f7f] disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => !isResetting && setResetTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Reset Staff Password</h2>
                <p className="text-[11px] text-gray-500">
                  {resetTarget.name} ({resetTarget.workerId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isResetting && setResetTarget(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResetSubmit} className="p-5 space-y-4">
              {resetError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {resetError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-gray-700">
                    New Password <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetPasswordInput(generateStrongPassword());
                      setShowResetPassword(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00A896] hover:text-[#007A74] cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Generate Random
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showResetPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={resetPasswordInput}
                    onChange={(e) => setResetPasswordInput(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 pl-3 pr-9 py-2 text-xs font-mono text-gray-900 focus:border-[#00A896] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isResetting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008f7f] disabled:opacity-60 cursor-pointer"
                >
                  {isResetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-Time Credentials Modal (Backdrop click disabled to prevent accidental loss) */}
      {oneTimeCreds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden">
            <div className="bg-amber-50 border-b border-amber-200 px-5 py-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-amber-900">
                  {oneTimeCreds.mode === "created"
                    ? "Account Created — One-Time Credentials"
                    : "Password Reset — One-Time Credentials"}
                </h2>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  This popup only appears once. Please copy and share these credentials with the
                  employee before closing.
                </p>
              </div>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Employee</span>
                  <span className="font-semibold text-gray-900">{oneTimeCreds.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Role</span>
                  <span className="font-semibold text-gray-900">{oneTimeCreds.roleLabel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Worker ID</span>
                  <span className="font-mono font-semibold text-gray-900">
                    {oneTimeCreds.workerId}
                  </span>
                </div>
                {oneTimeCreds.referralCode && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">Referral Code</span>
                    <span className="font-mono font-bold text-[#007A74]">
                      {oneTimeCreds.referralCode}
                    </span>
                  </div>
                )}
              </div>

              {/* Email Copy Box */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-500 mb-1">Email</label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-mono text-gray-900 select-all truncate">
                    {oneTimeCreds.email}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("email", oneTimeCreds.email)}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    {copiedField === "email" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Password Copy Box */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                  Password
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-mono text-gray-900 select-all truncate">
                    {oneTimeCreds.password}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy("password", oneTimeCreds.password)}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    {copiedField === "password" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    "all",
                    [
                      `ToenToen Internal Account (${oneTimeCreds.roleLabel})`,
                      `Name: ${oneTimeCreds.name}`,
                      `Worker ID: ${oneTimeCreds.workerId}`,
                      ...(oneTimeCreds.referralCode
                        ? [`Referral Code: ${oneTimeCreds.referralCode}`]
                        : []),
                      `Email: ${oneTimeCreds.email}`,
                      `Password: ${oneTimeCreds.password}`,
                    ].join("\n")
                  )
                }
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-[#007A74] hover:bg-teal-100 transition-colors cursor-pointer"
              >
                {copiedField === "all" ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    All Credentials Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy All Credentials
                  </>
                )}
              </button>

              <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasConfirmedCopy}
                  onChange={(e) => setHasConfirmedCopy(e.target.checked)}
                  className="mt-0.5 rounded border-gray-300 text-[#00A896] focus:ring-[#00A896]"
                />
                <span className="text-xs text-gray-700">
                  I have copied and saved these credentials. I understand this popup will not appear
                  again.
                </span>
              </label>

              <div className="pt-2 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  disabled={!hasConfirmedCopy}
                  onClick={() => setOneTimeCreds(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008f7f] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Done & Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
