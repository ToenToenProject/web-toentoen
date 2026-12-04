"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { SmLoginHistoryEntry } from '@/constants/socialMediaData';
import { ADMIN_TABLE_CLASSES, AdminPagination } from '@/components/admin/ui/AdminTable';
import { Check } from 'lucide-react';
import { smmService, SmmChannelItem } from '@/services/smmService';

interface SmCredentialsViewProps {
  onBack?: () => void;
}

export const SmCredentialsView: React.FC<SmCredentialsViewProps> = ({ onBack }) => {
  const [channels, setChannels] = useState<SmmChannelItem[]>([]);
  const [history, setHistory] = useState<SmLoginHistoryEntry[]>([]);
  const [requested, setRequested] = useState<boolean>(false);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    smmService.getChannels().then(setChannels).catch(() => {});
    smmService
      .getLoginHistory()
      .then((rows) => {
        const mapped = (rows || []).map((r: any) => ({
          dateTime: r.dateTime || r.loginAt || '-',
          loginFrom: r.loginFrom || r.device || 'Web Browser',
          location: r.location || r.ipAddress || '-',
          status: (r.status === 'Active Now' || r.isActive ? 'Active Now' : 'Signed Out') as 'Active Now' | 'Signed Out',
        }));
        setHistory(mapped);
      })
      .catch(() => {});
  }, []);

  const totalPages = Math.ceil(history.length / pageSize) || 1;
  const paginatedHistory = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return history.slice(start, start + pageSize);
  }, [history, currentPage, pageSize]);

  const toggleConnection = async (chan: string) => {
    try {
      await smmService.toggleChannel(chan);
      const updated = await smmService.getChannels();
      setChannels(updated);
    } catch (err) {
      console.error('Failed to toggle channel:', err);
    }
  };

  const handleRequestPasswordChange = async () => {
    try {
      await smmService.requestPasswordChange('Permintaan perubahan password dari Social Media Command Center');
      setRequested(true);
    } catch (err) {
      console.error('Failed to request password change:', err);
    }
  };

  return (
    <div className="space-y-5">
      {/* Title with back button */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="p-1.5 rounded-lg hover:bg-gray-200/60 text-gray-500 transition-colors cursor-pointer"
            title="Back to dashboard"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
        )}
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Account &amp; Credentials</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Kelola koneksi channel, keamanan password, dan riwayat login akun Social Media.
          </p>
        </div>
      </div>

      {/* Top Split: Connected channel access + Password & access */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Connected channel access (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200/90 p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-gray-900">Connected channel access</h2>
          <p className="text-xs text-gray-500 mb-4">Account roles are assigned through the organization directory.</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {channels.map((chan) => (
              <div
                key={chan.id || chan.channel}
                className="bg-white border border-gray-200/90 rounded-xl p-3 flex flex-col justify-between hover:border-gray-300 transition-colors"
              >
                <div>
                  <span className="text-xs font-bold text-gray-900 block">{chan.channel}</span>
                  <span className="text-[11px] text-gray-400 block truncate">{chan.handle}</span>
                </div>

                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => toggleConnection(chan.channel)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-2xs transition-colors cursor-pointer"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        chan.status === 'Connected' ? 'bg-emerald-500' : 'bg-gray-400'
                      }`}
                    />
                    <span>{chan.status}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Password & access (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-gray-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Password &amp; access</h2>
              <p className="text-xs text-gray-500 mt-0.5">Password changes require approval from CTO / Tech Lead.</p>
            </div>

            <button
              type="button"
              disabled={requested}
              onClick={handleRequestPasswordChange}
              className="px-3.5 py-2 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-70 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors shrink-0"
            >
              {requested ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>Requested</span>
                </span>
              ) : (
                'Request password change'
              )}
            </button>
          </div>

          <div className="bg-gray-100/70 border border-gray-200 rounded-lg p-3 flex items-center gap-2.5 text-xs text-gray-600">
            <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <span>Two-factor device verification is enabled for this account.</span>
          </div>
        </div>
      </div>

      {/* Login History */}
      <div className="bg-white rounded-xl border border-gray-200/90 shadow-2xs overflow-hidden">
        <div className="p-5 pb-3">
          <h2 className="text-sm font-bold text-gray-900">Login History</h2>
          <p className="text-xs text-gray-500 mt-0.5">Recent sessions and device verifications.</p>
        </div>

        <div className="overflow-auto max-h-[380px] custom-scrollbar border-t border-gray-200/80">
          <table className={ADMIN_TABLE_CLASSES.table}>
            <thead className={ADMIN_TABLE_CLASSES.thead}>
              <tr>
                <th className="py-3 px-4">DATE &amp; TIME</th>
                <th className="py-3 px-4">LOGIN FROM</th>
                <th className="py-3 px-4">LOCATION</th>
                <th className="py-3 px-4">STATUS</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_CLASSES.tbody}>
              {paginatedHistory.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-gray-400">
                    Belum ada riwayat login.
                  </td>
                </tr>
              ) : (
                paginatedHistory.map((item, idx) => (
                  <tr key={idx} className={ADMIN_TABLE_CLASSES.tr}>
                    <td className="py-3 px-4 font-medium text-gray-900 tabular-nums">{item.dateTime}</td>
                    <td className="py-3 px-4 text-gray-600">{item.loginFrom}</td>
                    <td className="py-3 px-4 text-gray-600">{item.location}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            item.status === 'Active Now' ? 'bg-emerald-500' : 'bg-gray-400'
                          }`}
                        />
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-200/80">
          <AdminPagination
            page={currentPage}
            limit={pageSize}
            total={history.length}
            totalPages={totalPages}
            itemCount={paginatedHistory.length}
            onPageChange={setCurrentPage}
            onLimitChange={(val) => {
              setPageSize(val);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>
    </div>
  );
};
