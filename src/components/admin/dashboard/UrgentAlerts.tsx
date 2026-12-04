"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { UrgentAlert } from '@/constants/api/admin/dashboardData';

interface Props {
  alerts: UrgentAlert[];
}

export const UrgentAlerts: React.FC<Props> = ({ alerts }) => {
  const router = useRouter();

  const handleTakeAction = (alert: UrgentAlert & { action_url?: string }) => {
    const cleanId = String(alert.id || '').replace(/^#+/, '').trim();
    const upperId = cleanId.toUpperCase();
    const alertType = String(alert.type || '').toLowerCase();

    if (alertType === 'report' || upperId.startsWith('RPT-')) {
      router.push(`/admin/staff/report?id=${encodeURIComponent(cleanId)}`);
    } else if (alertType === 'support_ticket' || upperId.startsWith('TCK-')) {
      router.push(`/admin/staff/report?id=${encodeURIComponent(cleanId)}&tab=ticket`);
    } else {
      router.push(`/admin/staff/inbox?id=${encodeURIComponent(cleanId)}`);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm flex flex-col lg:col-span-1">
      <div className="p-4 sm:p-6 border-b border-gray-100 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-800">Urgent alerts &amp; SLA breaches</h3>
          <p className="text-xs text-gray-500 mt-1">Requires action</p>
        </div>
        <span className="min-w-7 h-7 px-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-2xs">
          {alerts.length}
        </span>
      </div>
      <div className="p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[400px]">
        {alerts.map((alert, idx) => (
          <div key={idx} className="border border-gray-200 rounded-xl p-4">
            <div className="flex justify-between text-xs mb-2">
              <span className="font-semibold text-red-500">{alert.id}</span>
              <span className="text-gray-500 font-medium">{alert.timeRemaining}</span>
            </div>
            <p className="text-sm font-semibold text-gray-900 mb-4">{alert.issue}</p>
            <button
              onClick={() => handleTakeAction(alert)}
              className="w-full border border-gray-300 rounded-lg py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50 transition-colors"
            >
              Take Action
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
