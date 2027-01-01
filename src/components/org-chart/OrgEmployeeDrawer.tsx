"use client";

import React, { useEffect, useState } from "react";
import {
  Briefcase,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Mail,
  Quote,
  Users,
  X,
} from "lucide-react";
import type { OrgChartNodeData } from "@/services/orgChartService";

interface OrgEmployeeDrawerProps {
  employee: OrgChartNodeData | null;
  manager: OrgChartNodeData | null;
  onClose: () => void;
  onFocusNode: (nodeId: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const OrgEmployeeDrawer: React.FC<OrgEmployeeDrawerProps> = ({
  employee,
  manager,
  onClose,
  onFocusNode,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!employee) return null;

  const directEmployees = (employee.children || []).filter((c) => c.type === "employee");
  const directDivisions = (employee.children || []).filter((c) => c.type === "division");

  const handleCopyEmail = async () => {
    if (!employee.email) return;
    try {
      await navigator.clipboard.writeText(employee.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <aside
      aria-label="Employee Overview"
      className="absolute top-0 right-0 z-30 h-full w-full sm:w-[360px] bg-white border-l border-gray-200 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
    >
      {/* Top Header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-sm font-bold text-gray-900">Employee Overview</h2>
          <p className="text-[11px] text-gray-500">General profile & reporting structure</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close overview"
          className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:text-gray-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Identity Hero */}
        <div className="flex flex-col items-center text-center">
          {employee.avatarUrl ? (
            <img
              src={employee.avatarUrl}
              alt={employee.name}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-teal-100 shadow-sm"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-teal-50 border-2 border-teal-100 text-[#007A74] font-bold text-xl flex items-center justify-center shadow-sm">
              {getInitials(employee.name)}
            </div>
          )}

          <h3 className="text-base font-bold text-gray-900 mt-3">{employee.name}</h3>
          <p className="text-xs font-medium text-[#007A74] mt-0.5">{employee.jobTitle}</p>

          <div className="flex items-center justify-center gap-2 mt-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#007A74]">
              <Building2 className="w-3 h-3" />
              {employee.division}
            </span>
            {employee.workerId && (
              <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-mono font-medium text-gray-600">
                {employee.workerId}
              </span>
            )}
          </div>
        </div>

        {/* General Details */}
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-gray-500 min-w-0">
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Role</span>
            </div>
            <span className="font-semibold text-gray-900 text-right">{employee.roleLabel}</span>
          </div>

          {employee.email && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-gray-500 min-w-0">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Email</span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-medium text-gray-900 truncate max-w-[165px]" title={employee.email}>
                  {employee.email}
                </span>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  title="Copy email"
                  className="text-gray-400 hover:text-[#007A74] transition-colors cursor-pointer shrink-0"
                >
                  {copiedEmail ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}

          {employee.linkedinUrl && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500">LinkedIn</span>
              <a
                href={employee.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#007A74] hover:underline"
              >
                View Profile
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* Bio / Quote */}
        {(employee.bio || employee.quoteHighlight) && (
          <div className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">About</h4>
            {employee.quoteHighlight && (
              <div className="rounded-xl bg-teal-50/60 border border-teal-100 p-3 text-xs text-gray-700 italic flex items-start gap-2">
                <Quote className="w-3.5 h-3.5 text-[#00A896] shrink-0 mt-0.5" />
                <span>
                  &ldquo;{employee.quoteHighlight}
                  {employee.quoteRest ? ` ${employee.quoteRest}` : ""}&rdquo;
                </span>
              </div>
            )}
            {employee.bio && (
              <p className="text-xs text-gray-600 leading-relaxed">{employee.bio}</p>
            )}
          </div>
        )}

        {/* Reports To */}
        {manager && manager.type === "employee" && (
          <div className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Reports To
            </h4>
            <button
              type="button"
              onClick={() => onFocusNode(manager.id)}
              className="w-full rounded-xl border border-gray-200 bg-white p-3 flex items-center gap-3 hover:border-[#00A896] hover:bg-teal-50/30 transition-all text-left cursor-pointer"
            >
              {manager.avatarUrl ? (
                <img
                  src={manager.avatarUrl}
                  alt={manager.name}
                  className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-teal-50 text-[#007A74] font-bold text-xs flex items-center justify-center shrink-0">
                  {getInitials(manager.name)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-gray-900 truncate">{manager.name}</div>
                <div className="text-[11px] text-gray-500 truncate">{manager.jobTitle}</div>
              </div>
            </button>
          </div>
        )}

        {/* Direct Reports */}
        {(directEmployees.length > 0 || directDivisions.length > 0) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Direct Reports &amp; Teams
              </h4>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                <Users className="w-3 h-3" />
                {employee.totalSubtreeCount} total
              </span>
            </div>

            <div className="space-y-2">
              {directEmployees.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => onFocusNode(report.id)}
                  className="w-full rounded-xl border border-gray-200 bg-white p-2.5 flex items-center gap-2.5 hover:border-[#00A896] hover:bg-teal-50/30 transition-all text-left cursor-pointer"
                >
                  {report.avatarUrl ? (
                    <img
                      src={report.avatarUrl}
                      alt={report.name}
                      className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                      {getInitials(report.name)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-gray-900 truncate">{report.name}</div>
                    <div className="text-[11px] text-gray-500 truncate">{report.jobTitle}</div>
                  </div>
                </button>
              ))}

              {directDivisions.map((div) => (
                <button
                  key={div.id}
                  type="button"
                  onClick={() => onFocusNode(div.id)}
                  className="w-full rounded-xl border border-dashed border-gray-300 bg-gray-50/70 p-2.5 flex items-center gap-2.5 hover:border-[#00A896] hover:bg-teal-50/30 transition-all text-left cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-gray-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-gray-900 truncate">{div.name}</div>
                    <div className="text-[11px] text-gray-500 truncate">{div.jobTitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
