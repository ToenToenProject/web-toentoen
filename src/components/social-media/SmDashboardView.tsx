"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  SocialMetric,
  CalendarDay,
  CalendarPostItem,
  SocialTeamMember,
} from '@/constants/socialMediaData';
import { smmService } from '@/services/smmService';
import { SmAnalyticsTab, SmmInsightsChartData, PlatformInsightsData } from './SmAnalyticsTab';

type OverviewPlatformFilter = 'all' | 'instagram' | 'facebook' | 'tiktok';

const PLATFORM_TABS: Array<{ id: OverviewPlatformFilter; label: string; short: string; dot: string }> = [
  { id: 'all', label: 'All Channels', short: 'All', dot: 'bg-[#00A896]' },
  { id: 'instagram', label: 'Instagram', short: 'IG', dot: 'bg-pink-500' },
  { id: 'facebook', label: 'Facebook', short: 'FB', dot: 'bg-blue-500' },
  { id: 'tiktok', label: 'TikTok', short: 'TT', dot: 'bg-slate-900' },
];

interface SmDashboardViewProps {
  onCreatePost?: () => void;
}

export const SmDashboardView: React.FC<SmDashboardViewProps> = ({ onCreatePost }) => {
  const [calendarView, setCalendarView] = useState<'weekly' | 'monthly'>('weekly');
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [kpis, setKpis] = useState<SocialMetric[]>([
    { title: 'ENGAGEMENT RATE', value: '0%', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'TOTAL VIEWS (30D)', value: '0', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'TOTAL FOLLOWERS', value: '0', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'SCHEDULED POSTS', value: '0', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'OPEN INBOX', value: '0', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'CHANNEL HEALTH', value: '0%', subText: 'Loading...', subColor: 'text-gray-400' },
  ]);
  const [calendar, setCalendar] = useState<CalendarDay[]>([]);
  const [teamMembers, setTeamMembers] = useState<SocialTeamMember[]>([]);
  const [insightsChart, setInsightsChart] = useState<SmmInsightsChartData | null>(null);
  const [insightsByPlatform, setInsightsByPlatform] = useState<Record<string, PlatformInsightsData> | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics'>('overview');
  const [platformFilter, setPlatformFilter] = useState<OverviewPlatformFilter>('all');
  const [exporting, setExporting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [selectedCalendarPost, setSelectedCalendarPost] = useState<CalendarPostItem | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const data = await smmService.getOverview(selectedDate, calendarView);
      if (Array.isArray(data?.kpis)) setKpis(data.kpis);
      if (data?.insightsChart) setInsightsChart(data.insightsChart);
      if (data?.insightsByPlatform) setInsightsByPlatform(data.insightsByPlatform);
      if (Array.isArray(data?.calendar)) setCalendar(data.calendar);
      if (Array.isArray(data?.teamCapacity)) setTeamMembers(data.teamCapacity);
    } catch (err) {
      console.error('Failed to load SMM overview:', err);
    }
  }, [selectedDate, calendarView]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSyncInsights = async () => {
    try {
      setSyncing(true);
      await smmService.syncAnalytics();
      await loadOverview();
    } catch (err) {
      console.error('Sync insights failed:', err);
    } finally {
      setSyncing(false);
    }
  };

  const handleExportReport = async () => {
    try {
      setExporting(true);
      const blob = await smmService.exportReportCsv();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smm-performance-report-${selectedDate}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  const displayedKpis = useMemo(() => {
    const ig = insightsByPlatform?.instagram;
    const fb = insightsByPlatform?.facebook;
    const tt = insightsByPlatform?.tiktok;

    if (platformFilter === 'all') {
      return kpis.map((metric) => {
        const titleUpper = metric.title.toUpperCase();
        if (titleUpper.includes('VIEWS') || titleUpper.includes('IMPRESSION')) {
          return {
            ...metric,
            breakdown: [
              { label: 'IG', value: (ig?.totalViews30d ?? 0).toLocaleString('en-US'), dot: 'bg-pink-500' },
              { label: 'FB', value: (fb?.totalViews30d ?? 0).toLocaleString('en-US'), dot: 'bg-blue-500' },
              { label: 'TT', value: (tt?.totalViews30d ?? 0).toLocaleString('en-US'), dot: 'bg-slate-900' },
            ],
          };
        }
        if (titleUpper.includes('FOLLOWER')) {
          return {
            ...metric,
            breakdown: [
              { label: 'IG', value: (ig?.followers ?? 0).toLocaleString('en-US'), dot: 'bg-pink-500' },
              { label: 'FB', value: (fb?.followers ?? 0).toLocaleString('en-US'), dot: 'bg-blue-500' },
              { label: 'TT', value: (tt?.followers ?? 0).toLocaleString('en-US'), dot: 'bg-slate-900' },
            ],
          };
        }
        return { ...metric, breakdown: undefined };
      });
    }

    const p = insightsByPlatform?.[platformFilter];
    const pLabel = PLATFORM_TABS.find((t) => t.id === platformFilter)?.label || platformFilter;
    const views = p?.totalViews30d ?? 0;
    const viewers = p?.uniqueViewers30d ?? 0;
    const followers = p?.followers ?? 0;
    const growth = p?.followerGrowthPct ?? 0;
    const likes = p?.likesCount ?? 0;
    const engRate = views > 0 ? Math.round(((likes / views) * 100) * 100) / 100 : 0;

    return [
      {
        title: `${pLabel.toUpperCase()} ENGAGEMENT`,
        value: `${engRate}%`,
        subText: likes > 0 ? `${likes.toLocaleString('en-US')} total likes` : `From ${pLabel} account`,
        subColor: 'text-emerald-600',
        breakdown: undefined,
      },
      {
        title: `${pLabel.toUpperCase()} VIEWS (30D)`,
        value: views.toLocaleString('en-US'),
        subText: viewers > 0 ? `${viewers.toLocaleString('en-US')} unique viewers` : 'Last 30 days',
        subColor: 'text-teal-600',
        breakdown: undefined,
      },
      {
        title: `${pLabel.toUpperCase()} FOLLOWERS`,
        value: followers.toLocaleString('en-US'),
        subText: `${growth >= 0 ? '+' : ''}${growth}% growth (30d)`,
        subColor: growth >= 0 ? 'text-emerald-600' : 'text-rose-500',
        breakdown: undefined,
      },
      {
        ...(kpis[3] || { title: 'SCHEDULED POSTS', value: '0', subText: 'Scheduled content', subColor: 'text-gray-400' }),
        breakdown: undefined,
      },
      {
        ...(kpis[4] || { title: 'OPEN INBOX', value: '0', subText: 'All caught up', subColor: 'text-emerald-600' }),
        breakdown: undefined,
      },
      {
        title: 'ACCOUNT STATUS',
        value: p ? 'Connected' : 'Not Synced',
        subText: p?.handle ? `@${p.handle.replace(/^@/, '')}` : p?.accountName || `${pLabel} channel`,
        subColor: p ? 'text-emerald-600' : 'text-gray-400',
        breakdown: undefined,
      },
    ];
  }, [kpis, insightsByPlatform, platformFilter]);

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Dashboard</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Performance summary &amp; content schedule across all connected channels.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-2xs focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />

          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncInsights}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-60 text-gray-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <svg className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-teal-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{syncing ? 'Syncing...' : 'Sync Insights'}</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportReport}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-60 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <span>{exporting ? 'Exporting...' : 'Export Report'}</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
        </div>
      </div>

      {/* Dashboard Sub-Tabs + Platform Scope Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#00A896] text-white shadow-2xs'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-[#00A896] text-white shadow-2xs'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            Analytics
          </button>
        </div>

        {activeTab === 'overview' && (
          <div className="inline-flex items-center p-1 bg-slate-100/90 border border-slate-200/80 rounded-xl gap-0.5">
            {PLATFORM_TABS.map((tab) => {
              const active = platformFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPlatformFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${tab.dot}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeTab === 'analytics' ? (
        <SmAnalyticsTab
          insightsChart={insightsChart}
          insightsByPlatform={insightsByPlatform}
          onSync={handleSyncInsights}
          syncing={syncing}
        />
      ) : (
        <>
      {/* Metric Cards (Compact 3x2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {displayedKpis.map((metric, idx) => (
          <div key={idx} className="bg-white rounded-xl border border-gray-200/90 px-4 py-3 shadow-2xs flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block">
                {metric.title}
              </span>
              <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums my-1">
                {metric.value}
              </div>
              <span className={`text-[11.5px] font-medium block ${metric.subColor || 'text-gray-500'}`}>
                {metric.subText}
              </span>
            </div>

            {metric.breakdown && (
              <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center gap-3 flex-wrap">
                {metric.breakdown.map((item) => (
                  <span key={item.label} className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                    <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                    <span className="font-medium text-slate-400">{item.label}</span>
                    <span className="font-semibold text-slate-700">{item.value}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Middle Grid: Weekly Schedule + Team Capacity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Content Schedule (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-gray-200/90 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header with Switch & Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Content Schedule</h3>
                <p className="text-xs text-gray-500 mt-0.5">Scheduled content across connected channels</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Weekly/Monthly Segment */}
                <div className="inline-flex items-center p-1 bg-gray-100/90 border border-gray-200/80 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCalendarView('weekly')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      calendarView === 'weekly'
                        ? 'bg-white text-teal-700 shadow-2xs border border-gray-200/60'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Weekly
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarView('monthly')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      calendarView === 'monthly'
                        ? 'bg-white text-teal-700 shadow-2xs border border-gray-200/60'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Monthly
                  </button>
                </div>

                {/* Create & schedule post */}
                <button
                  type="button"
                  onClick={onCreatePost}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
                >
                  <span>+ Create &amp; Schedule Post</span>
                </button>
              </div>
            </div>

            {/* 7-Day / Monthly Calendar Grid */}
            <div className="overflow-x-auto pb-2 -mx-1 px-1 sm:mx-0 sm:px-0">
              <div className="grid grid-cols-7 border-t border-l border-gray-200 min-w-[620px]">
                {calendar.map((day: CalendarDay, dayIdx: number) => (
                  <div
                    key={day.dateString || `${day.dayName}-${day.dateNumber}-${dayIdx}`}
                    className={`p-2 flex flex-col border-r border-b border-gray-200 ${
                      calendarView === 'monthly' ? 'min-h-[115px]' : 'min-h-[220px]'
                    } ${
                      calendarView === 'monthly' && day.isCurrentMonth === false
                        ? 'bg-gray-50/70 opacity-60'
                        : 'bg-white'
                    }`}
                  >
                    {/* Day header */}
                    <div className="flex items-center justify-center gap-1 mb-2 text-center">
                      <span className="text-xs font-bold text-gray-700">
                        {day.dayName} {day.dateNumber}
                      </span>
                      {day.isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      )}
                    </div>

                    {/* Day cards */}
                    <div className="space-y-2 flex-1">
                      {day.posts.map((evt: CalendarPostItem, idx: number) => (
                        <div
                          key={evt.id || idx}
                          onClick={() => setSelectedCalendarPost(evt)}
                          className="bg-white border border-gray-200 rounded-lg p-2 shadow-2xs hover:border-[#00A896] transition-colors cursor-pointer"
                        >
                          <div className="text-[11px] font-bold text-gray-900">{evt.channel}</div>
                          <div className="text-[10px] text-gray-600 leading-tight mt-0.5 line-clamp-2">
                            {evt.title}
                          </div>
                          <div className="text-[10px] text-gray-400 mt-1 font-mono">{evt.time}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Status Legend */}
          <div className="flex items-center gap-4 text-xs text-gray-500 pt-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>Scheduled</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00A896]" />
              <span>Published</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-gray-400" />
              <span>Draft</span>
            </div>
          </div>
        </div>

        {/* Team Capacity (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-gray-200/90 p-5 shadow-2xs flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">Team Capacity</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {teamMembers.filter((m) => m.status === 'Online').length} online
            </p>
          </div>

          <div className="space-y-3 divide-y divide-gray-100 flex-1">
            {teamMembers.length === 0 ? (
              <p className="text-xs text-gray-400">No team members registered yet.</p>
            ) : (
              teamMembers.map((member) => (
                <div key={member.id} className="pt-3 first:pt-0 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {member.avatar && !member.avatar.includes('unsplash.com') && !member.avatar.includes('pravatar.cc') ? (
                      <img
                        src={member.avatar}
                        alt={member.name}
                        onError={(e) => {
                          e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
                        }}
                        className="w-7 h-7 rounded-full object-cover border border-gray-200 shrink-0"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center text-[11px] font-bold border border-teal-200/70 shrink-0">
                        {(member.name || 'S').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="text-xs font-semibold text-gray-800 truncate">{member.name}</span>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 shrink-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        member.status === 'Online' ? 'bg-emerald-500' : 'bg-gray-300'
                      }`}
                    />
                    {member.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
        </>
      )}

      {/* Calendar Post Detail Modal */}
      {selectedCalendarPost && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setSelectedCalendarPost(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-xl border border-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-gray-900">{selectedCalendarPost.channel}</span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    selectedCalendarPost.status === 'Published'
                      ? 'bg-teal-50 text-teal-700 border border-teal-200'
                      : selectedCalendarPost.status === 'Scheduled'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-gray-100 text-gray-600 border border-gray-200'
                  }`}
                >
                  {selectedCalendarPost.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCalendarPost(null)}
                className="text-gray-400 hover:text-gray-700 text-sm font-bold px-1.5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {selectedCalendarPost.mediaUrl && (
                <div className="w-full max-h-64 rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
                  {/\.(mp4|mov|webm|m4v)(\?|$)/i.test(selectedCalendarPost.mediaUrl) ? (
                    <video
                      src={selectedCalendarPost.mediaUrl}
                      controls
                      playsInline
                      className="w-full max-h-64 object-contain bg-black"
                    />
                  ) : (
                    <img
                      src={selectedCalendarPost.mediaUrl}
                      alt={selectedCalendarPost.title}
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.style.display = 'none';
                        const parent = target.parentElement;
                        if (parent && !parent.querySelector('[data-img-fallback]')) {
                          const fb = document.createElement('div');
                          fb.setAttribute('data-img-fallback', 'true');
                          fb.className = 'py-8 px-4 text-center text-xs text-gray-400';
                          fb.textContent = 'Pratinjau media tidak tersedia atau tautan CDN telah kedaluwarsa.';
                          parent.appendChild(fb);
                        }
                      }}
                      className="w-full max-h-64 object-contain bg-neutral-50"
                    />
                  )}
                </div>
              )}

              <div>
                <h4 className="text-sm font-bold text-gray-900">{selectedCalendarPost.title}</h4>
                <p className="text-[11px] text-gray-400 font-mono mt-0.5">
                  {selectedCalendarPost.scheduledAt
                    ? new Date(selectedCalendarPost.scheduledAt).toLocaleString('en-US', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : selectedCalendarPost.time}
                </p>
              </div>

              <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs text-gray-700 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                {selectedCalendarPost.content || 'No caption.'}
              </div>

              {selectedCalendarPost.postUrl && (
                <div className="flex justify-end pt-1">
                  <a
                    href={selectedCalendarPost.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    Open Post ↗
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
