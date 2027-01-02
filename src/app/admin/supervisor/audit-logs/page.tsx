"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Shield, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { Header } from '@/components/admin/dashboard/Header';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { adminOpsService, AdminAuditLogItem } from '@/services/adminOpsService';

const ENTITY_OPTIONS = [
  { value: 'ALL', label: 'All Entities' },
  { value: 'KYC', label: 'KYC Review' },
  { value: 'APP_ACCOUNT', label: 'App Account' },
  { value: 'MERCHANT', label: 'Merchant' },
  { value: 'BAN', label: 'Bans & Unbans' },
  { value: 'CATEGORY', label: 'Master Categories' },
  { value: 'SLA_POLICY', label: 'SLA Policies' },
  { value: 'AUTO_REPLY', label: 'Auto-Reply' },
  { value: 'CANNED_RESPONSE', label: 'Canned Responses' },
  { value: 'ANNOUNCEMENT', label: 'App Broadcasts' },
];

function getActionBadgeClass(action: string) {
  if (action.includes('REJECT') || action.includes('DELETE') || action.includes('BAN')) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (action.includes('APPROVE') || action.includes('CREATE')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  return 'bg-teal-50 text-teal-700 border-teal-200';
}

function AuditLogsContent() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [items, setItems] = useState<AdminAuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('ALL');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminOpsService.listAuditLogs({
        entityType,
        search: search.trim() || undefined,
        page,
        limit: 15,
      });
      setItems(res.items || []);
      setTotal(res.pagination?.total || 0);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, search, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <main className="w-full bg-[#F8FAFB] min-h-screen pb-24 md:pb-8">
      <Header
        userName={user?.name || 'Admin Supervisor'}
        userRole={user?.role || 'ADMIN_SPV'}
        avatarUrl="/assets/avatars/starter-photo-profile.jpg"
        onLogout={async () => {
          await logout();
          router.push('/login');
        }}
      />

      <div className="px-3 sm:px-6 pt-1 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#00A896]" />
              Admin Audit Logs
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Immutable activity trail for KYC, account moderation, merchant actions, SLA, and broadcasts
            </p>
          </div>
          <button
            type="button"
            onClick={loadLogs}
            className="h-9 px-3.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white border border-gray-200/90 rounded-xl p-3.5 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search actor, action, target ID, or reason..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 text-xs bg-white focus:border-[#00A896] focus:ring-2 focus:ring-[#00A896]/15 outline-none"
            />
          </div>
          <div className="w-full sm:w-52">
            <CustomSelect
              size="sm"
              value={entityType}
              onChange={(val) => {
                setEntityType(val);
                setPage(1);
              }}
              options={ENTITY_OPTIONS}
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs text-gray-800">
              <thead className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Reason / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                      No audit records match your current filter.
                    </td>
                  </tr>
                ) : (
                  items.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500 font-mono text-[11px]">
                        {new Date(log.createdAt).toLocaleString('en-US', {
                          month: 'short',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{log.actorName}</p>
                        <p className="text-[10px] text-gray-500">{log.actorRole}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold border ${getActionBadgeClass(
                            log.action
                          )}`}
                        >
                          {log.action.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-800">{log.entityLabel || log.entityId}</p>
                        <p className="text-[10px] text-gray-500 font-mono">
                          {log.entityType} · {log.entityId.slice(0, 14)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-gray-600 max-w-xs">
                        {log.reason ? (
                          <p className="line-clamp-2">{log.reason}</p>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/60 flex items-center justify-between text-xs text-gray-600">
            <span>
              Total <strong className="text-gray-900">{total}</strong> records · Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function AdminAuditLogsPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'C_LEVEL', 'CMO']}>
      <AuditLogsContent />
    </RoleGuard>
  );
}
