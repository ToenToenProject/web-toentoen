"use client";

import React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Building2, ChevronDown, ChevronUp, Crown, Users } from "lucide-react";
import type { FlowOrgNodeData } from "@/lib/orgChartLayout";

interface DivisionTheme {
  accentBg: string;
  softBg: string;
  ring: string;
  badge: string;
  iconText: string;
}

function getDivisionTheme(division: string): DivisionTheme {
  const d = division.toLowerCase();
  if (d.includes("leadership") || d.includes("executive")) {
    return {
      accentBg: "from-[#00A896] to-[#028090]",
      softBg: "bg-teal-50/80",
      ring: "ring-teal-200",
      badge: "bg-teal-50 text-[#007A74] border-teal-200/80",
      iconText: "text-[#007A74]",
    };
  }
  if (d.includes("support") || d.includes("admin")) {
    return {
      accentBg: "from-sky-500 to-blue-500",
      softBg: "bg-sky-50/80",
      ring: "ring-sky-200",
      badge: "bg-sky-50 text-sky-700 border-sky-200/80",
      iconText: "text-sky-600",
    };
  }
  if (d.includes("sales")) {
    return {
      accentBg: "from-emerald-500 to-teal-500",
      softBg: "bg-emerald-50/80",
      ring: "ring-emerald-200",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      iconText: "text-emerald-600",
    };
  }
  if (d.includes("social") || d.includes("marketing")) {
    return {
      accentBg: "from-amber-500 to-orange-500",
      softBg: "bg-amber-50/80",
      ring: "ring-amber-200",
      badge: "bg-amber-50 text-amber-700 border-amber-200/80",
      iconText: "text-amber-600",
    };
  }
  if (d.includes("it") || d.includes("tech")) {
    return {
      accentBg: "from-indigo-500 to-blue-600",
      softBg: "bg-indigo-50/80",
      ring: "ring-indigo-200",
      badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
      iconText: "text-indigo-600",
    };
  }
  if (d.includes("design")) {
    return {
      accentBg: "from-pink-500 to-rose-500",
      softBg: "bg-pink-50/80",
      ring: "ring-pink-200",
      badge: "bg-pink-50 text-pink-700 border-pink-200/80",
      iconText: "text-pink-600",
    };
  }
  if (d.includes("qa")) {
    return {
      accentBg: "from-violet-500 to-purple-500",
      softBg: "bg-violet-50/80",
      ring: "ring-violet-200",
      badge: "bg-violet-50 text-violet-700 border-violet-200/80",
      iconText: "text-violet-600",
    };
  }
  return {
    accentBg: "from-slate-500 to-slate-600",
    softBg: "bg-slate-100/80",
    ring: "ring-slate-200",
    badge: "bg-slate-50 text-slate-700 border-slate-200/80",
    iconText: "text-slate-600",
  };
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

  const theme = getDivisionTheme(node.division || "");
  const isExecutive =
    node.role === "CEO" ||
    node.role === "COO" ||
    node.role === "CMO" ||
    node.role === "C_LEVEL";

  if (node.type === "division") {
    return (
      <div
        className={`relative w-[276px] rounded-2xl bg-white border transition-all duration-150 select-none ${
          isSelected
            ? "border-[#00A896] ring-4 ring-[#00A896]/15 shadow-lg"
            : "border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.06)] hover:border-slate-300 hover:shadow-[0_6px_20px_rgba(15,23,42,0.09)]"
        } ${isDimmed ? "opacity-30" : "opacity-100"}`}
      >
        <Handle
          type="target"
          position={Position.Top}
          className="!w-2 !h-2 !bg-slate-300 !border-white !opacity-0"
        />

        <div className={`h-1.5 w-full rounded-t-2xl bg-gradient-to-r ${theme.accentBg}`} />

        <div className="px-4 py-3.5 flex items-center gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl ${theme.softBg} ${theme.iconText} ring-1 ${theme.ring} flex items-center justify-center shrink-0`}
          >
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold text-slate-900 truncate">{node.name}</div>
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 mt-0.5">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>{node.jobTitle}</span>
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
            className="nodrag nopan absolute -bottom-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600 shadow-sm hover:border-[#00A896] hover:bg-teal-50 hover:text-[#007A74] transition-all cursor-pointer"
          >
            {isCollapsed ? (
              <>
                <ChevronDown className="w-3 h-3" />
                <span>+{node.totalSubtreeCount}</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3 h-3" />
                <span>{node.directReportCount}</span>
              </>
            )}
          </button>
        )}

        <Handle
          type="source"
          position={Position.Bottom}
          className="!w-2 !h-2 !bg-slate-300 !border-white !opacity-0"
        />
      </div>
    );
  }

  return (
    <div
      onClick={() => onSelectNode(node.id)}
      className={`group relative w-[276px] rounded-2xl bg-white border transition-all duration-150 cursor-pointer select-none ${
        isSelected
          ? "border-[#00A896] ring-4 ring-[#00A896]/15 shadow-lg -translate-y-0.5"
          : "border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.06)] hover:border-[#00A896]/70 hover:shadow-[0_8px_24px_rgba(15,23,42,0.10)] hover:-translate-y-0.5"
      } ${isDimmed ? "opacity-30" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !bg-slate-300 !border-white !opacity-0"
      />

      {/* Gradient Accent Top Bar */}
      <div className={`h-1.5 w-full rounded-t-2xl bg-gradient-to-r ${theme.accentBg}`} />

      {/* Main Card Content */}
      <div className="px-4 pt-3.5 pb-3">
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {node.avatarUrl ? (
              <img
                src={node.avatarUrl}
                alt={node.name}
                className={`w-11 h-11 rounded-xl object-cover ring-2 ${theme.ring} shadow-xs`}
              />
            ) : (
              <div
                className={`w-11 h-11 rounded-xl ${theme.softBg} ${theme.iconText} ring-2 ${theme.ring} font-bold text-xs flex items-center justify-center shadow-xs`}
              >
                {getInitials(node.name)}
              </div>
            )}
            {isExecutive && (
              <span
                title="Executive Leadership"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#00A896] text-white flex items-center justify-center ring-2 ring-white shadow-xs"
              >
                <Crown className="w-2.5 h-2.5" />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div
              className="text-[13px] font-bold text-slate-900 truncate leading-snug group-hover:text-[#007A74] transition-colors"
              title={node.name}
            >
              {node.name}
            </div>
            <div
              className="text-[11px] font-medium text-slate-500 truncate mt-0.5"
              title={node.jobTitle}
            >
              {node.jobTitle}
            </div>
          </div>
        </div>

        {/* Footer Metadata Row */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold truncate max-w-[175px] ${theme.badge}`}
          >
            {node.division}
          </span>

          {node.totalSubtreeCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
              <Users className="w-2.5 h-2.5 text-slate-400" />
              {node.totalSubtreeCount}
            </span>
          ) : (
            <span className="text-[10px] font-mono text-slate-400 shrink-0">
              {node.workerId || ""}
            </span>
          )}
        </div>
      </div>

      {/* Floating Collapse / Expand Pill */}
      {hasChildren && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(node.id);
          }}
          title={isCollapsed ? "Expand branch" : "Collapse branch"}
          className="nodrag nopan absolute -bottom-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600 shadow-sm hover:border-[#00A896] hover:bg-teal-50 hover:text-[#007A74] transition-all cursor-pointer"
        >
          {isCollapsed ? (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>+{node.totalSubtreeCount}</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>{node.directReportCount}</span>
            </>
          )}
        </button>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !bg-slate-300 !border-white !opacity-0"
      />
    </div>
  );
});
