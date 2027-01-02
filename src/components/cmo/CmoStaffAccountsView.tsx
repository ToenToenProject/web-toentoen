"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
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
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import {
  createStaffAccount,
  deleteStaffAccount,
  listStaffAccounts,
  listStaffManagementRequests,
  listSupervisors,
  ManageableStaffRole,
  reassignStaffSupervisor,
  resetStaffAccountPassword,
  reviewStaffManagementRequest,
  StaffAccountItem,
  StaffManagementRequestItem,
  SupervisorSummary,
  toggleStaffAccountStatus,
} from "@/services/staffAccountService";

const ROLE_OPTIONS: Array<{ value: ManageableStaffRole; label: string; badgeClass: string }> = [
  { value: "ADMIN", label: "Staff Admin", badgeClass: "bg-sky-50 text-sky-700 border-sky-200" },
  { value: "ADMIN_SPV", label: "Supervisor Admin", badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { value: "SALES", label: "Staff Sales", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "SALES_SPV", label: "Supervisor Sales", badgeClass: "bg-teal-50 text-teal-700 border-teal-200" },
  { value: "MARKETING", label: "Staff Marketing", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "MARKETING_SPV", label: "Supervisor Marketing", badgeClass: "bg-orange-50 text-orange-700 border-orange-200" },
  { value: "CONTENT_CREATOR", label: "Staff Marketing", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" },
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

interface CmoStaffAccountsViewProps {
  mode?: "c_level" | "supervisor";
  supervisorDivision?: "ADMIN" | "SALES" | "MARKETING";
  initialTab?: "accounts" | "approvals";
}

const STAFF_ROLES_REQUIRING_SUPERVISOR: ManageableStaffRole[] = [
  "ADMIN",
  "SALES",
  "MARKETING",
  "CONTENT_CREATOR",
];

function getStaffDivisionForRole(role: string): "ADMIN" | "SALES" | "MARKETING" | null {
  const r = role.toUpperCase();
  if (r === "ADMIN" || r === "STAFF_ADMIN") return "ADMIN";
  if (r === "SALES") return "SALES";
  if (r === "MARKETING" || r === "CONTENT_CREATOR") return "MARKETING";
  return null;
}

export const CmoStaffAccountsView: React.FC<CmoStaffAccountsViewProps> = ({
  mode = "c_level",
  supervisorDivision,
  initialTab = "accounts",
}) => {
  const isSupervisorMode = mode === "supervisor";
  const [activeTab, setActiveTab] = useState<"accounts" | "approvals">(initialTab);
  const [accounts, setAccounts] = useState<StaffAccountItem[]>([]);
  const [supervisors, setSupervisors] = useState<SupervisorSummary[]>([]);
  const [requests, setRequests] = useState<StaffManagementRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Create Modal State
  const defaultCreateRole: ManageableStaffRole =
    isSupervisorMode && supervisorDivision ? supervisorDivision : "ADMIN";
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRole, setFormRole] = useState<ManageableStaffRole>(defaultCreateRole);
  const [formSupervisorId, setFormSupervisorId] = useState<string>("");
  const [formPhone, setFormPhone] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Transfer Supervisor Modal State
  const [transferTarget, setTransferTarget] = useState<StaffAccountItem | null>(null);
  const [transferToSupervisorId, setTransferToSupervisorId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [transferError, setTransferError] = useState<string | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);

  // GitHub-style Danger Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<StaffAccountItem | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Review Approval State
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});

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
      const [accData, spvData, reqData] = await Promise.all([
        listStaffAccounts(undefined, { managed: isSupervisorMode }),
        listSupervisors(isSupervisorMode ? supervisorDivision : undefined).catch(() => []),
        listStaffManagementRequests().catch(() => []),
      ]);
      setAccounts(accData);
      setSupervisors(spvData);
      setRequests(reqData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load staff accounts.");
    } finally {
      setIsLoading(false);
    }
  }, [isSupervisorMode, supervisorDivision]);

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
    setFormRole(defaultCreateRole);
    setFormSupervisorId("");
    setFormPhone("");
    setFormPassword(generateStrongPassword());
    setShowPassword(true);
    setCreateError(null);
    setIsCreateOpen(true);
  };

  const eligibleSupervisorsForCreate = useMemo(() => {
    const div = getStaffDivisionForRole(formRole);
    if (!div) return [];
    return supervisors.filter((s) => s.division === div);
  }, [supervisors, formRole]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!formName.trim() || !formEmail.trim() || formPassword.length < 6) {
      setCreateError("Please fill in full name, valid email, and password (min. 6 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      const needsSupervisor = !isSupervisorMode && STAFF_ROLES_REQUIRING_SUPERVISOR.includes(formRole);
      const created = await createStaffAccount({
        name: formName.trim(),
        email: formEmail.trim(),
        password: formPassword,
        role: isSupervisorMode ? defaultCreateRole : formRole,
        supervisorId: needsSupervisor ? formSupervisorId || null : undefined,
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

  const openTransferModal = (acc: StaffAccountItem) => {
    setTransferTarget(acc);
    setTransferToSupervisorId("");
    setTransferReason("");
    setTransferError(null);
  };

  const eligibleSupervisorsForTransfer = useMemo(() => {
    if (!transferTarget) return [];
    const div = getStaffDivisionForRole(transferTarget.role);
    if (!div) return [];
    return supervisors.filter((s) => s.division === div && s.id !== transferTarget.supervisorId);
  }, [supervisors, transferTarget]);

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget || !transferToSupervisorId) return;
    setIsTransferring(true);
    setTransferError(null);
    try {
      const res = await reassignStaffSupervisor(transferTarget.id, {
        toSupervisorId: transferToSupervisorId,
        reason: transferReason.trim() || undefined,
      });
      setTransferTarget(null);
      setNotice(
        res.mode === "DIRECT"
          ? `${transferTarget.name} has been reassigned to the selected supervisor.`
          : `Transfer request for ${transferTarget.name} has been submitted for C-Level approval.`
      );
      await fetchAccounts();
    } catch (err) {
      setTransferError(err instanceof Error ? err.message : "Failed to transfer staff.");
    } finally {
      setIsTransferring(false);
    }
  };

  const openDeleteModal = (acc: StaffAccountItem) => {
    setDeleteTarget(acc);
    setDeleteConfirmInput("");
    setDeleteReason("");
    setDeleteError(null);
  };

  const isDeleteConfirmationValid = useMemo(() => {
    if (!deleteTarget) return false;
    const typed = deleteConfirmInput.trim().toLowerCase();
    if (!typed) return false;
    const wid = deleteTarget.workerId.trim().toLowerCase();
    const em = (deleteTarget.email || "").trim().toLowerCase();
    return typed === wid || (Boolean(em) && typed === em);
  }, [deleteTarget, deleteConfirmInput]);

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget || !isDeleteConfirmationValid) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await deleteStaffAccount(deleteTarget.id, {
        confirmation: deleteConfirmInput.trim(),
        reason: deleteReason.trim() || undefined,
      });
      setDeleteTarget(null);
      setNotice(
        res.mode === "DIRECT"
          ? `Account ${deleteTarget.name} (${deleteTarget.workerId}) has been deleted safely. Historical data remains preserved.`
          : `Deletion request for ${deleteTarget.name} (${deleteTarget.workerId}) has been sent to C-Level for approval.`
      );
      await fetchAccounts();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete account.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReviewRequest = async (reqId: string, decision: "APPROVED" | "REJECTED") => {
    setReviewingId(reqId);
    setError(null);
    try {
      await reviewStaffManagementRequest(reqId, {
        decision,
        reviewNotes: reviewNotesMap[reqId]?.trim() || undefined,
      });
      setNotice(
        decision === "APPROVED"
          ? "Request approved and applied successfully."
          : "Request declined."
      );
      await fetchAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process approval.");
    } finally {
      setReviewingId(null);
    }
  };

  const pendingRequestsCount = useMemo(
    () => requests.filter((r) => r.status === "PENDING").length,
    [requests]
  );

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
          <h1 className="text-xl font-bold text-gray-900">
            {isSupervisorMode ? "My Team Staff Accounts" : "Staff Account Management"}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {isSupervisorMode
              ? "Create and manage staff accounts directly under your supervision. Transfers and deletions require C-Level approval."
              : "Create and manage Admin, Sales, and Social Media staff accounts, supervisor assignments, and approval requests."}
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

      {/* Mode Tabs: Staff Accounts vs Pending Approvals */}
      <div className="inline-flex items-center p-1 bg-white border border-gray-200 rounded-xl shadow-2xs gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("accounts")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "accounts"
              ? "bg-[#00A896] text-white shadow-2xs"
              : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>{isSupervisorMode ? "My Staff" : "Staff Accounts"}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("approvals")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "approvals"
              ? "bg-[#00A896] text-white shadow-2xs"
              : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          <span>{isSupervisorMode ? "My Requests" : "Pending Approvals"}</span>
          {pendingRequestsCount > 0 && (
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === "approvals"
                  ? "bg-white/20 text-white"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {pendingRequestsCount}
            </span>
          )}
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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

      {/* Approvals Tab */}
      {activeTab === "approvals" && (
        <div className="rounded-xl border border-gray-200 bg-white shadow-xs overflow-hidden">
          <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                {isSupervisorMode ? "Submitted Transfer & Deletion Requests" : "Supervisor Transfer & Deletion Approvals"}
              </h2>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {isSupervisorMode
                  ? "Track the approval status of your supervisor transfer and account deletion requests."
                  : "Review and approve or decline staff reassignment and account deletion requests from Supervisors."}
              </p>
            </div>
          </div>

          {requests.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-gray-400">
              No staff management requests yet.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {requests.map((req) => {
                const isTransfer = req.type === "REASSIGN_SUPERVISOR";
                const isPending = req.status === "PENDING";
                return (
                  <div key={req.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                            isTransfer
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {isTransfer ? (
                            <ArrowRightLeft className="w-3 h-3" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                          {isTransfer ? "Transfer Supervisor" : "Delete Account"}
                        </span>
                        <span className="text-xs font-bold text-gray-900">
                          {req.targetUser.name}{" "}
                          <span className="font-mono font-medium text-gray-400">
                            ({req.targetUser.workerId})
                          </span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                            req.status === "PENDING"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : req.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      <div className="text-xs text-gray-600">
                        Requested by <span className="font-semibold text-gray-800">{req.requestedBy.name}</span>
                        {isTransfer && (
                          <>
                            {" · "}
                            <span>{req.fromSupervisor?.name || "Unassigned"}</span>
                            {" → "}
                            <span className="font-semibold text-teal-700">
                              {req.toSupervisor?.name || "-"}
                            </span>
                          </>
                        )}
                      </div>

                      {req.reason && (
                        <p className="text-[11px] text-gray-500">Reason: {req.reason}</p>
                      )}
                      {req.reviewNotes && (
                        <p className="text-[11px] text-gray-500 italic">
                          Review note ({req.reviewedBy?.name || "C-Level"}): {req.reviewNotes}
                        </p>
                      )}
                      <div className="text-[10.5px] text-gray-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(req.createdAt).toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>

                    {!isSupervisorMode && isPending && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={reviewNotesMap[req.id] || ""}
                          onChange={(e) =>
                            setReviewNotesMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Optional note..."
                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-800 w-full sm:w-44 focus:border-[#00A896] focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={reviewingId === req.id}
                            onClick={() => handleReviewRequest(req.id, "APPROVED")}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00A896] hover:bg-[#008f80] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={reviewingId === req.id}
                            onClick={() => handleReviewRequest(req.id, "REJECTED")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Decline
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Filters & Table */}
      {activeTab === "accounts" && (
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
            {!isSupervisorMode && (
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
                  { value: "MARKETING", label: "Staff Marketing", dotClass: "bg-amber-500" },
                  { value: "MARKETING_SPV", label: "Supervisor Marketing", dotClass: "bg-orange-500" },
                ]}
              />
            )}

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
                {!isSupervisorMode && <th className="px-4 py-3">Supervisor</th>}
                <th className="px-4 py-3">Referral</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={isSupervisorMode ? 6 : 7} className="px-4 py-10 text-center text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#00A896]" />
                    Loading staff accounts...
                  </td>
                </tr>
              ) : paginatedAccounts.length === 0 ? (
                <tr>
                  <td colSpan={isSupervisorMode ? 6 : 7} className="px-4 py-10 text-center text-gray-400">
                    No staff accounts match your filters.
                  </td>
                </tr>
              ) : (
                paginatedAccounts.map((acc) => {
                  const isProtectedCLevel = ["C_LEVEL", "CEO", "COO", "CMO", "TECHNOLOGY_TEAM_LEADER"].includes(
                    (acc.role || "").toUpperCase()
                  );
                  const canTransfer = Boolean(getStaffDivisionForRole(acc.role));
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
                      {!isSupervisorMode && (
                        <td className="px-4 py-3 text-gray-700">
                          {acc.supervisor ? (
                            <div>
                              <div className="font-medium text-gray-800">{acc.supervisor.name}</div>
                              <div className="text-[10.5px] text-gray-400 font-mono">
                                {acc.supervisor.workerId}
                              </div>
                            </div>
                          ) : canTransfer ? (
                            <span className="text-[11px] text-gray-400 italic">Unassigned</span>
                          ) : (
                            <span className="text-[11px] text-gray-300">—</span>
                          )}
                        </td>
                      )}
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
                        <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                          {canTransfer && (
                            <button
                              type="button"
                              onClick={() => openTransferModal(acc)}
                              className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50/70 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                              title={
                                isSupervisorMode
                                  ? "Request Transfer to Another Supervisor"
                                  : "Assign / Transfer Supervisor"
                              }
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              Transfer
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openResetModal(acc)}
                            className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                            title="Reset Password"
                          >
                            <KeyRound className="w-3 h-3" />
                            Reset
                          </button>
                          {!isProtectedCLevel && (
                            <>
                              <button
                                type="button"
                                disabled={togglingUserId === acc.id}
                                onClick={() => handleToggleStatus(acc)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                  acc.isActive
                                    ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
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
                              <button
                                type="button"
                                onClick={() => openDeleteModal(acc)}
                                className="inline-flex items-center justify-center rounded-md border border-red-200 bg-red-50/70 p-1.5 text-red-600 hover:bg-red-100 transition-colors cursor-pointer"
                                title={
                                  isSupervisorMode
                                    ? "Request Account Deletion (Requires C-Level Approval)"
                                    : "Delete Staff Account"
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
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
      )}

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
                  {isSupervisorMode ? (
                    <div className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700">
                      {ROLE_OPTIONS.find((r) => r.value === defaultCreateRole)?.label || defaultCreateRole}
                    </div>
                  ) : (
                    <StaffCustomSelect
                      fullWidth
                      ariaLabel="Select staff role"
                      value={formRole}
                      onChange={(val) => {
                        setFormRole(val as ManageableStaffRole);
                        setFormSupervisorId("");
                      }}
                      options={[
                        { value: "ADMIN", label: "Staff Admin", dotClass: "bg-sky-500" },
                        { value: "ADMIN_SPV", label: "Supervisor Admin", dotClass: "bg-indigo-500" },
                        { value: "SALES", label: "Staff Sales", dotClass: "bg-emerald-500" },
                        { value: "SALES_SPV", label: "Supervisor Sales", dotClass: "bg-teal-500" },
                        { value: "MARKETING", label: "Staff Marketing", dotClass: "bg-amber-500" },
                        { value: "MARKETING_SPV", label: "Supervisor Marketing", dotClass: "bg-orange-500" },
                      ]}
                    />
                  )}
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

              {isSupervisorMode ? (
                <div className="rounded-lg border border-teal-200/80 bg-teal-50/60 px-3 py-2 text-[11px] text-teal-800">
                  This new staff account will automatically be assigned under your supervision.
                </div>
              ) : (
                STAFF_ROLES_REQUIRING_SUPERVISOR.includes(formRole) && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Assign to Supervisor (Optional)
                    </label>
                    <StaffCustomSelect
                      fullWidth
                      ariaLabel="Select supervisor"
                      value={formSupervisorId}
                      onChange={setFormSupervisorId}
                      options={[
                        { value: "", label: "Unassigned (No Supervisor)" },
                        ...eligibleSupervisorsForCreate.map((s) => ({
                          value: s.id,
                          label: `${s.name} (${s.workerId})`,
                          dotClass: "bg-teal-500",
                        })),
                      ]}
                    />
                  </div>
                )
              )}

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

      {/* Transfer Supervisor Modal */}
      {transferTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => !isTransferring && setTransferTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    {isSupervisorMode ? "Request Supervisor Transfer" : "Assign / Transfer Supervisor"}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {transferTarget.name} ({transferTarget.workerId})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isTransferring && setTransferTarget(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleTransferSubmit} className="p-5 space-y-4">
              {transferError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {transferError}
                </div>
              )}

              <div className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-gray-600">
                Current Supervisor:{" "}
                <span className="font-semibold text-gray-900">
                  {transferTarget.supervisor
                    ? `${transferTarget.supervisor.name} (${transferTarget.supervisor.workerId})`
                    : "Unassigned"}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Transfer to Supervisor <span className="text-red-500">*</span>
                </label>
                {eligibleSupervisorsForTransfer.length === 0 ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    No other active supervisor available in this division.
                  </p>
                ) : (
                  <StaffCustomSelect
                    fullWidth
                    ariaLabel="Target supervisor"
                    value={transferToSupervisorId}
                    onChange={setTransferToSupervisorId}
                    options={[
                      { value: "", label: "Select target supervisor..." },
                      ...eligibleSupervisorsForTransfer.map((s) => ({
                        value: s.id,
                        label: `${s.name} (${s.workerId})`,
                        dotClass: "bg-indigo-500",
                      })),
                    ]}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Reason (Optional)
                </label>
                <textarea
                  rows={2}
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="e.g. Supervisor resignation, workload balancing..."
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-900 focus:border-[#00A896] focus:outline-none"
                />
              </div>

              {isSupervisorMode && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  This transfer will be sent to C-Level for approval before taking effect.
                </p>
              )}

              <div className="pt-2 border-t border-gray-100 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isTransferring}
                  onClick={() => setTransferTarget(null)}
                  className="rounded-lg border border-gray-200 px-3.5 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isTransferring || !transferToSupervisorId}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                >
                  {isTransferring && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isSupervisorMode ? "Submit Transfer Request" : "Reassign Supervisor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GitHub-Style Danger Delete Account Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-red-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-red-50/80 border-b border-red-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-red-900">
                    {isSupervisorMode ? "Request Account Deletion" : "Delete Staff Account"}
                  </h2>
                  <p className="text-[11px] text-red-700">
                    Dangerous action — please read carefully before continuing.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isDeleting && setDeleteTarget(null)}
                className="text-red-400 hover:text-red-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDeleteSubmit} className="p-5 space-y-4">
              {deleteError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {deleteError}
                </div>
              )}

              <div className="rounded-xl border border-red-200/80 bg-red-50/50 p-3.5 text-xs text-red-900 space-y-1.5">
                <p className="font-semibold">
                  You are about to {isSupervisorMode ? "request deletion of" : "permanently remove"}{" "}
                  <span className="underline">{deleteTarget.name}</span> ({deleteTarget.workerId}).
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-red-800">
                  <li>
                    The account will be removed from Staff Management, Organization Chart, and all active login sessions will be revoked immediately.
                  </li>
                  <li>
                    Historical records (tickets, merchants, referral tracking, and work hours logs) remain safely preserved for audit purposes.
                  </li>
                  {isSupervisorMode && (
                    <li className="font-semibold">
                      Because you are a Supervisor, this request requires C-Level approval before execution.
                    </li>
                  )}
                </ul>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Reason for deletion (Optional)
                </label>
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="e.g. Resigned, duplicate account..."
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-900 focus:border-red-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">
                  To confirm, type{" "}
                  <code className="px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200 font-mono font-bold text-gray-900">
                    {deleteTarget.workerId}
                  </code>
                  {deleteTarget.email ? (
                    <>
                      {" "}or{" "}
                      <code className="px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200 font-mono font-bold text-gray-900">
                        {deleteTarget.email}
                      </code>
                    </>
                  ) : null}{" "}
                  below:
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={deleteConfirmInput}
                  onChange={(e) => setDeleteConfirmInput(e.target.value)}
                  placeholder={deleteTarget.workerId}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs font-mono text-gray-900 focus:border-red-500 focus:ring-2 focus:ring-red-100 focus:outline-none"
                />
              </div>

              <div className="pt-2 border-t border-gray-100 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-lg border border-gray-200 px-3.5 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isDeleting || !isDeleteConfirmationValid}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  {isSupervisorMode ? "Submit Deletion Request" : "I understand, delete account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
