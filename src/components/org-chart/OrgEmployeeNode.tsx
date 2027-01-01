"use client";

import React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { FlowOrgNodeData } from "@/lib/orgChartLayout";

function getDivisionDotColor(division: string): string {
  const d = division.toLowerCase();
  if (d.includes("leadership") || d.includes("executive")) return "bg-[#00A896]";
  if (d.includes("support") || d.includes("admin")) return "bg-sky-500";
  if (d.includes("sales")) return "bg-emerald-500";
  if (d.includes("social") || d.includes("marketing")) return "bg-amber-500";
  if (d.includes("it") || d.includes("tech")) return "bg-indigo-500";
  if (d.includes("design")) return "bg-rose-400";
  if (d.includes("qa")) return "bg-violet-500";
  return "bg-slate-400";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const OrgEmployeeNode = React.memo(function OrgEmployeeNode({ data }: NodeProps) {
  const { node, isCollapsed, isSelected, isDimmed, hasChildren, onToggleCollapse, onSelectNode } =
    data as unknown as FlowOrgNodeData;

  const dotColor = getDivisionDotColor(node.division || "");
  const isCeo = node.role === "CEO";

  if (node.type === "division") {
    return (
      <div
        className={`relative w-[248px] rounded-xl bg-slate-50/95 border px-4 py-3 transition-all duration-150 select-none ${
          isSelected
            ? "border-[#00A896] ring-2 ring-[#00A896]/20"
            : "border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-slate-300"
        } ${isDimmed ? "opacity-25" : "opacity-100"}`}
      >
        <Handle
          type="target"
          position={Position.Top}
          className="!w-1.5 !h-1.5 !bg-transparent !border-0 !opacity-0"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
            <span className="text-[12.5px] font-semibold text-slate-800 tracking-[-0.01em] truncate">
              {node.name}
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-500 bg-white border border-slate-200/80 rounded-md px-2 py-0.5 shrink-0">
            {node.totalSubtreeCount}
          </span>
        </div>

        {hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(node.id);
            }}
            aria-label={isCollapsed ? "Expand division" : "Collapse division"}
            className="nodrag nopan absolute -bottom-2.5 left-1/2 -translate-x-1/2 h-5 inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-500 shadow-[0_1px_2px_rgba(16,24,40,0.06)] hover:border-[#00A896] hover:text-[#007A74] transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <>
                <ChevronDown className="w-3 h-3" />
                <span>+{node.totalSubtreeCount}</span>
              </>
            ) : (
              <ChevronUp className="w-3 h-3" />
            )}
          </button>
        )}

        <Handle
          type="source"
          position={Position.Bottom}
          className="!w-1.5 !h-1.5 !bg-transparent !border-0 !opacity-0"
        />
      </div>
    );
  }

  return (
    <div
      onClick={() => onSelectNode(node.id)}
      className={`group relative w-[248px] rounded-xl border px-3.5 py-3 transition-all duration-150 cursor-pointer select-none ${
        isCeo
          ? isSelected
            ? "bg-slate-900 border-[#00A896] ring-2 ring-[#00A896]/30 shadow-lg"
            : "bg-slate-900 border-slate-800 shadow-[0_4px_14px_rgba(15,23,42,0.18)] hover:border-slate-700"
          : isSelected
            ? "bg-white border-[#00A896] ring-2 ring-[#00A896]/20 shadow-[0_6px_18px_rgba(0,168,150,0.10)]"
            : "bg-white border-slate-200/90 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:border-slate-300 hover:shadow-[0_6px_16px_rgba(16,24,40,0.07)]"
      } ${isDimmed ? "opacity-25" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-1.5 !h-1.5 !bg-transparent !border-0 !opacity-0"
      />

      <div className="flex items-start gap-3">
        {node.avatarUrl ? (
          <img
            src={node.avatarUrl}
            alt={node.name}
            className={`w-10 h-10 rounded-full object-cover shrink-0 ${
              isCeo ? "ring-1 ring-white/20" : "ring-1 ring-black/[0.06]"
            }`}
          />
        ) : (
          <div
            className={`w-10 h-10 rounded-full font-semibold text-xs flex items-center justify-center shrink-0 ${
              isCeo
                ? "bg-white/10 text-white ring-1 ring-white/15"
                : "bg-slate-100 text-slate-600 ring-1 ring-black/[0.04]"
            }`}
          >
            {getInitials(node.name)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div
            className={`text-[13px] font-semibold tracking-[-0.01em] truncate leading-tight ${
              isCeo ? "text-white" : "text-slate-900 group-hover:text-[#007A74] transition-colors"
            }`}
            title={node.name}
          >
            {node.name}
          </div>
          <div
            className={`text-[11.5px] truncate mt-0.5 leading-snug ${
              isCeo ? "text-slate-300" : "text-slate-500"
            }`}
            title={node.jobTitle}
          >
            {node.jobTitle}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
              <span
                className={`text-[10.5px] font-medium truncate ${
                  isCeo ? "text-slate-400" : "text-slate-500"
                }`}
              >
                {node.division}
              </span>
            </div>

            {node.totalSubtreeCount > 0 && (
              <span
                className={`text-[10.5px] font-medium tabular-nums shrink-0 ${
                  isCeo ? "text-slate-400" : "text-slate-400"
                }`}
              >
                {node.totalSubtreeCount} {node.totalSubtreeCount === 1 ? "report" : "reports"}
              </span>
            )}
          </div>
        </div>
      </div>

      {hasChildren && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(node.id);
          }}
          title={isCollapsed ? "Expand branch" : "Collapse branch"}
          className={`nodrag nopan absolute -bottom-2.5 left-1/2 -translate-x-1/2 h-5 inline-flex items-center gap-0.5 rounded-full border px-2 text-[10px] font-semibold shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-colors cursor-pointer ${
            isCeo
              ? "border-slate-700 bg-slate-800 text-slate-200 hover:border-[#00A896] hover:text-white"
              : "border-slate-200 bg-white text-slate-500 hover:border-[#00A896] hover:text-[#007A74]"
          }`}
        >
          {isCollapsed ? (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>+{node.totalSubtreeCount}</span>
            </>
          ) : (
            <ChevronUp className="w-3 h-3" />
          )}
        </button>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-1.5 !h-1.5 !bg-transparent !border-0 !opacity-0"
      />
    </div>
  );
});
