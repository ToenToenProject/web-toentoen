"use client";

import React, { useState, useEffect } from 'react';
import { CMO_DIVISIONS_DATA, DivisionData } from '@/constants/cmoData';
import { cmoService } from '@/services/cmoService';
import { DatePickerModal } from '@/components/ui/DatePickerModal';
import { CmoDivisionSkeleton } from '@/components/ui/Skeleton';
import { CooScorecardsSection } from '@/components/cmo/CooScorecardsSection';

const getSafeAvatar = (url?: string) => {
  if (!url || url.includes('unsplash.com') || url.includes('pravatar.cc') || url.includes('dummy')) {
    return '/assets/avatars/starter-photo-profile.jpg';
  }
  return url;
};

export const CmoAdminTabView: React.FC = () => {
  const [divisions, setDivisions] = useState<DivisionData[]>(CMO_DIVISIONS_DATA);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedDateObj, setSelectedDateObj] = useState<Date>(() => new Date());
  const [dateLabel, setDateLabel] = useState<string>(() => {
    const now = new Date();
    const day = now.getDate();
    const months = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    return `Hari Ini, ${day} ${months[now.getMonth()]} ${now.getFullYear()}`;
  });
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [expandedDivisions, setExpandedDivisions] = useState<Record<string, boolean>>({
    'div-a': true,
    'div-b': false,
    'div-c': false,
  });

  const fetchOverview = async (dateStr: string) => {
    try {
      setLoading(true);
      const res = await cmoService.getSupportOverview(dateStr);
      if (res && Array.isArray(res.divisions) && res.divisions.length > 0) {
        setDivisions(res.divisions);
      }
    } catch (err) {
      console.error("Gagal mengambil data support overview CMO:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview(selectedDate);
  }, [selectedDate]);

  const toggleDivision = (divisionId: string) => {
    setExpandedDivisions((prev) => ({
      ...prev,
      [divisionId]: !prev[divisionId],
    }));
  };

  const handleApplyDate = (date: Date, formattedLabel: string, isoDate: string) => {
    setSelectedDate(isoDate);
    setSelectedDateObj(date);
    setDateLabel(formattedLabel);
  };

  const handleExportReport = async () => {
    try {
      await cmoService.exportSupportReport(selectedDate);
      return;
    } catch {
      // Fallback to client-side CSV construction if upstream export endpoint is unreachable
    }

    const csvHeaders = [
      "Division",
      "Role",
      "Name",
      "Total Active Tickets",
      "Open",
      "Pending",
      "Unassigned",
      "Response Time",
      "Response Time Trend",
      "Avg Resolution Time",
      "Resolution Time Trend",
      "CSAT Score",
      "CSAT Detail",
      "SLA Compliance",
      "SLA Breaches"
    ];

    const rows: (string | number)[][] = [];

    divisions.forEach((div) => {
      if (div.supervisor) {
        rows.push([
          `"${div.name}"`,
          div.supervisor.role || "Supervisor",
          `"${(div.supervisor.name || '').replace(/"/g, '""')}"`,
          div.supervisor.metrics?.activeTickets?.total ?? 0,
          div.supervisor.metrics?.activeTickets?.open ?? 0,
          div.supervisor.metrics?.activeTickets?.pending ?? 0,
          div.supervisor.metrics?.activeTickets?.unassigned ?? 0,
          `"${div.supervisor.metrics?.responseTime || ''}"`,
          `"${div.supervisor.metrics?.responseTimeTrend || ''}"`,
          `"${div.supervisor.metrics?.avgResolutionTime || ''}"`,
          `"${div.supervisor.metrics?.resolutionTimeTrend || ''}"`,
          `"${div.supervisor.metrics?.csatScore || ''}"`,
          `"${div.supervisor.metrics?.csatScoreDetail || ''}"`,
          `"${div.supervisor.metrics?.slaCompliance || ''}"`,
          `"${div.supervisor.metrics?.slaBreaches || ''}"`,
        ]);
      }
      if (Array.isArray(div.members)) {
        div.members.forEach((m) => {
          rows.push([
            `"${div.name}"`,
            m.role || "Admin",
            `"${(m.name || '').replace(/"/g, '""')}"`,
            m.metrics?.activeTickets?.total ?? 0,
            m.metrics?.activeTickets?.open ?? 0,
            m.metrics?.activeTickets?.pending ?? 0,
            m.metrics?.activeTickets?.unassigned ?? 0,
            `"${m.metrics?.responseTime || ''}"`,
            `"${m.metrics?.responseTimeTrend || ''}"`,
            `"${m.metrics?.avgResolutionTime || ''}"`,
            `"${m.metrics?.resolutionTimeTrend || ''}"`,
            `"${m.metrics?.csatScore || ''}"`,
            `"${m.metrics?.csatScoreDetail || ''}"`,
            `"${m.metrics?.slaCompliance || ''}"`,
            `"${m.metrics?.slaBreaches || ''}"`,
          ]);
        });
      }
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [csvHeaders.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `cmo_support_overview_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Overview Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900">Ringkasan Operasional Support</h2>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto">
          {/* Date Picker Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDatePickerOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-xs cursor-pointer transition-colors"
            >
              <span>{dateLabel}</span>
              <svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>

          {/* Export Report */}
          <button
            type="button"
            onClick={handleExportReport}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <span>Ekspor Laporan</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
        </div>
      </div>

      {/* Performance Overview Container */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs relative">
        {loading && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex items-center justify-center z-10 rounded-xl">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-700 bg-white px-3 py-1.5 rounded-full shadow-sm border border-gray-100">
              <div className="w-3.5 h-3.5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
              <span>Memuat data overview...</span>
            </div>
          </div>
        )}

        <CooScorecardsSection selectedDate={selectedDate} embedded />
      </div>

      {/* Modal Popup Date Picker */}
      <DatePickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        selectedDate={selectedDateObj}
        onApply={handleApplyDate}
      />
    </div>
  );
};
