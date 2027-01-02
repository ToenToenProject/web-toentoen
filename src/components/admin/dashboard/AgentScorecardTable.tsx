"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Award, Clock, ShieldCheck, AlertTriangle } from 'lucide-react';
import { adminOpsService, AgentScorecardRow } from '@/services/adminOpsService';

export const AgentScorecardTable: React.FC = () => {
  const [agents, setAgents] = useState<AgentScorecardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');

  const loadScorecard = useCallback(async (selectedRange: '7d' | '30d' | '90d') => {
    setLoading(true);
    try {
      const end = new Date();
      const start = new Date();
      const days = selectedRange === '7d' ? 7 : selectedRange === '30d' ? 30 : 90;
      start.setDate(start.getDate() - days);

      const res = await adminOpsService.getAgentScorecard({
        startDate: start.toISOString().split('T')[0],
        endDate: end.toISOString().split('T')[0],
      });
      setAgents(res.agents || []);
    } catch {
      setAgents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScorecard(range);
  }, [range, loadScorecard]);

  return (
    <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
      <div className="px-4 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 text-sm">CS Agent Performance Scorecard</h3>
            <p className="text-[11px] text-gray-500">
              Individual ticket resolution, response speed, and SLA compliance
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-xs font-semibold">
          {(['7d', '30d', '90d'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                range === r
                  ? 'bg-white text-gray-900 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : '90 Days'}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-xs text-gray-800">
          <thead className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
            <tr>
              <th className="px-4 py-2.5">Agent</th>
              <th className="px-4 py-2.5 text-center">Active</th>
              <th className="px-4 py-2.5 text-center">Solved</th>
              <th className="px-4 py-2.5 text-center">Avg Response</th>
              <th className="px-4 py-2.5 text-center">Avg Resolution</th>
              <th className="px-4 py-2.5 text-center">SLA Breaches</th>
              <th className="px-4 py-2.5 text-right">SLA Compliance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  Loading agent scorecard...
                </td>
              </tr>
            ) : agents.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                  No active CS agents found.
                </td>
              </tr>
            ) : (
              agents.map((a) => (
                <tr key={a.agentId} className="hover:bg-gray-50/70 transition-colors">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={a.avatarUrl || '/assets/avatars/starter-photo-profile.jpg'}
                        alt={a.name}
                        onError={(e) => {
                          e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
                        }}
                        className="w-7 h-7 rounded-full object-cover border border-gray-200"
                      />
                      <div>
                        <p className="font-semibold text-gray-900 leading-tight">{a.name}</p>
                        <p className="text-[10px] text-gray-500">
                          {a.workerId} · {a.jobTitle}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-center font-semibold text-amber-700 tabular-nums">
                    {a.activeTickets}
                  </td>
                  <td className="px-4 py-2.5 text-center font-bold text-emerald-700 tabular-nums">
                    {a.solvedTickets}
                  </td>
                  <td className="px-4 py-2.5 text-center text-gray-700 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-gray-400" />
                      {a.avgResponseMinutes > 0 ? `${a.avgResponseMinutes}m` : '-'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-center text-gray-700 tabular-nums">
                    {a.avgResolutionMinutes > 0 ? `${a.avgResolutionMinutes}m` : '-'}
                  </td>
                  <td className="px-4 py-2.5 text-center tabular-nums">
                    {a.slaBreachCount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">
                        <AlertTriangle className="w-3 h-3" />
                        {a.slaBreachCount}
                      </span>
                    ) : (
                      <span className="text-gray-400">0</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold ${
                        a.slaComplianceRate >= 90
                          ? 'bg-emerald-50 text-emerald-700'
                          : a.slaComplianceRate >= 70
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {a.slaComplianceRate}%
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
