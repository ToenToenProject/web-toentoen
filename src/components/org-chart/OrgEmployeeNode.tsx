"use client";

import React from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Building2, ChevronDown, ChevronUp, Users } from "lucide-react";
import type { FlowOrgNodeData } from "@/lib/orgChartLayout";

function getDivisionAccent(division: string): { bar: string; badge: string } {
  const d = division.toLowerCase();
  if (d.includes("leadership") || d.includes("executive")) {
    return { bar: "bg-[#00A896]", badge: "bg-teal-50 text-[#007A74] border-teal-200" };
  }
  if (d.includes("support") || d.includes("admin")) {
    return { bar: "bg-sky-500", badge: "bg-sky-50 text-sky-700 border-sky-200" };
  }
  if (d.includes("sales")) {
    return { bar: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (d.includes("social") || d.includes("marketing")) {
    return { bar: "bg-amber-500", badge: "bg-amber-50 text-amber-700 border-amber-200" };
  }
  if (d.includes("it") || d.includes("tech")) {
    return { bar: "bg-indigo-500", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  }
  if (d.includes("design")) {
    return { bar: "bg-pink-500", badge: "bg-pink-50 text-pink-700 border-pink-200" };
  }
  if (d.includes("qa")) {
    return { bar: "bg-violet-500", badge: "bg-violet-50 text-violet-700 border-violet-200" };
  }
  return { bar: "bg-slate-400", badge: "bg-slate-50 text-slate-700 border-slate-200" };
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

  const accent = getDivisionAccent(node.division || "");

  if (node.type === "division") {
    return (
      <div
        className={`relative w-[252px] rounded-xl bg-white border transition-all duration-150 select-none ${
          isSelected
            ? "border-[#00A896] ring-2 ring-[#00A896]/25 shadow-md"
            : "border-gray-200/90 shadow-xs hover:border-gray-300 hover:shadow-sm"
        } ${isDimmed ? "opacity-30" : "opacity-100"}`}
      >
        <Handle
          type="target"
          position={Position.Top}
          className="!w-2 !h-2 !bg-gray-300 !border-white !opacity-0"
        />

        <div className={`h-1.5 w-full rounded-t-xl ${accent.bar}`} />

        <div className="px-3.5 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-gray-900 truncate">{node.name}</div>
            <div className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
              <Users className="w-3 h-3" />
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
            className="nodrag nopan absolute -bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-gray-600 shadow-xs hover:border-[#00A896] hover:text-[#007A74] transition-colors cursor-pointer"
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
          className="!w-2 !h-2 !bg-gray-300 !border-white !opacity-0"
        />
      </div>
    );
  }

  return (
    <div
      onClick={() => onSelectNode(node.id)}
      className={`relative w-[252px] rounded-xl bg-white border transition-all duration-150 cursor-pointer select-none ${
        isSelected
          ? "border-[#00A896] ring-2 ring-[#00A896]/25 shadow-md"
          : "border-gray-200/90 shadow-xs hover:border-[#00A896]/60 hover:shadow-md"
      } ${isDimmed ? "opacity-30" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !bg-gray-300 !border-white !opacity-0"
      />

      <div className={`h-1.5 w-full rounded-t-xl ${accent.bar}`} />

      <div className="p-3.5">
        <div className="flex items-center gap-3">
          {node.avatarUrl ? (
            <img
              src={node.avatarUrl}
              alt={node.name}
              className="w-10 h-10 rounded-full object-cover border border-gray-200 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 text-[#007A74] font-bold text-xs flex items-center justify-center shrink-0">
              {getInitials(node.name)}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-gray-900 truncate" title={node.name}>
              {node.name}
            </div>
            <div className="text-[11px] text-gray-600 truncate mt-0.5" title={node.jobTitle}>
              {node.jobTitle}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold truncate max-w-[165px] ${accent.badge}`}
          >
            {node.division}
          </span>
          {node.totalSubtreeCount > 0 && (
            <span className="text-[10px] font-medium text-gray-400 shrink-0">
              {node.totalSubtreeCount} {node.totalSubtreeCount === 1 ? "report" : "reports"}
            </span>
          )}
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
          className="nodrag nopan absolute -bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-gray-600 shadow-xs hover:border-[#00A896] hover:text-[#007A74] transition-colors cursor-pointer"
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
        className="!w-2 !h-2 !bg-gray-300 !border-white !opacity-0"
      />
    </div>
  );
});
