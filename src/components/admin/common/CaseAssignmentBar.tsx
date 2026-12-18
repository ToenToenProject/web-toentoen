"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRightLeft,
  Check,
  Hand,
  Lock,
  ShieldAlert,
  X,
} from "lucide-react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { useAuth } from "@/context/AuthContext";
import {
  assignmentService,
  type CaseAssignmentInfo,
  type CaseType,
  type PendingTransferInfo,
} from "@/services/assignmentService";

interface StaffOption {
  user_id?: string;
  id: string;
  name: string;
  role: string;
}

interface CaseAssignmentBarProps {
  caseType: CaseType;
  caseId: string;
  assignment?: CaseAssignmentInfo | null;
  pendingTransfer?: PendingTransferInfo | null;
  isTakenOverReadOnly?: boolean;
  takenOverBadge?: string | null;
  canClaim?: boolean;
  canTransfer?: boolean;
  canTakeOver?: boolean;
  isSolved?: boolean;
  onUpdated?: () => void;
}

export const CaseAssignmentBar: React.FC<CaseAssignmentBarProps> = ({
  caseType,
  caseId,
  assignment,
  pendingTransfer,
  isTakenOverReadOnly,
  takenOverBadge,
  canClaim,
  canTransfer,
  canTakeOver,
  isSolved,
  onUpdated,
}) => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<"transfer" | "reassign" | null>(
    null,
  );
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [reason, setReason] = useState("");

  const userRole = String(user?.role || "").toUpperCase();
  const isSpvOrCLevel = [
    "ADMIN_SPV",
    "SUPERVISOR_ADMIN",
    "C_LEVEL",
    "CEO",
    "COO",
  ].includes(userRole);
  const isOwner = Boolean(user?.id && assignment?.owner_user_id === user.id);
  const solved = Boolean(
    isSolved ||
      ["SOLVED", "CLOSED", "ENDED", "RESOLVED", "REJECTED", "DISMISSED"].includes(
        String(assignment?.status || "").toUpperCase(),
      ),
  );

  useEffect(() => {
    if (!modalMode) return;
    assignmentService
      .listStaff()
      .then((list) => {
        const filtered = list.filter(
          (s: StaffOption) => (s.user_id || s.id) !== user?.id,
        );
        setStaffOptions(filtered);
        if (filtered.length > 0) {
          setSelectedUserId(filtered[0].user_id || filtered[0].id);
        }
      })
      .catch(() => {});
  }, [modalMode, user?.id]);

  const runAction = async (fn: () => Promise<any>) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
      onUpdated?.();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to process action.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    if (modalMode === "transfer") {
      await runAction(async () => {
        await assignmentService.requestTransfer(
          caseType,
          caseId,
          selectedUserId,
          reason,
        );
        setModalMode(null);
        setReason("");
      });
    } else if (modalMode === "reassign") {
      await runAction(async () => {
        await assignmentService.forceReassign(
          caseType,
          caseId,
          selectedUserId,
          reason,
        );
        setModalMode(null);
        setReason("");
      });
    }
  };

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {isTakenOverReadOnly ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
            <Lock className="w-3.5 h-3.5" />
            {takenOverBadge ||
              `Taken over by ${assignment?.taken_over_by_name || "Supervisor"}`}
          </span>
        ) : assignment?.owner_name ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-100 text-teal-800 font-semibold">
            Assigned to: {assignment.owner_name}
            {isOwner ? " (You)" : ""}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-200 text-gray-700 font-semibold">
            Unassigned
          </span>
        )}

        {pendingTransfer && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 font-medium">
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Awaiting Supervisor Approval: {pendingTransfer.from_user_name} →{" "}
            {pendingTransfer.to_user_name}
          </span>
        )}

        {errorMsg && (
          <span className="text-red-600 font-medium">{errorMsg}</span>
        )}
      </div>

      {!solved && (
      <div className="flex flex-wrap items-center gap-2">
        {canClaim && !isTakenOverReadOnly && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(() => assignmentService.claim(caseType, caseId))
            }
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00A896] hover:bg-[#008f80] text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Hand className="w-3.5 h-3.5" />
            Claim Case
          </button>
        )}

        {canTransfer && isOwner && !isSpvOrCLevel && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setModalMode("transfer")}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Transfer Case
          </button>
        )}

        {pendingTransfer && user?.id === pendingTransfer.from_user_id && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runAction(() =>
                assignmentService.cancelTransfer(pendingTransfer.id),
              )
            }
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Cancel Transfer
          </button>
        )}

        {pendingTransfer && isSpvOrCLevel && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(() =>
                  assignmentService.approveTransfer(pendingTransfer.id),
                )
              }
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Approve Transfer
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(() =>
                  assignmentService.declineTransfer(pendingTransfer.id),
                )
              }
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Decline
            </button>
          </>
        )}

        {canTakeOver && isSpvOrCLevel && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(() => assignmentService.takeOver(caseType, caseId))
              }
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Take Over
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setModalMode("reassign")}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Reassign
            </button>
          </>
        )}
      </div>
      )}

      {modalMode && !solved && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={handleSubmitModal}
            className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-gray-900">
                {modalMode === "transfer"
                  ? "Request Case Transfer (Supervisor Approval)"
                  : "Reassign Case to Another Admin"}
              </h4>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <CustomSelect
              label="Target Admin"
              size="sm"
              value={selectedUserId}
              onChange={setSelectedUserId}
              placeholder="Select target admin..."
              options={staffOptions.map((s) => ({
                value: String(s.user_id || s.id),
                label: `${s.name} (${s.role})`,
              }))}
            />

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {modalMode === "transfer"
                  ? "Transfer Reason (Required)"
                  : "Reassignment Note (Optional)"}
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required={modalMode === "transfer"}
                minLength={modalMode === "transfer" ? 3 : 0}
                rows={3}
                placeholder="Explain the reason for transferring this case..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00A896] hover:bg-[#008f80] text-white disabled:opacity-50 cursor-pointer"
              >
                {modalMode === "transfer"
                  ? "Send to Supervisor"
                  : "Reassign Now"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
