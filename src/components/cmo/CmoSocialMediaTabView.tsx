"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  SocialMetric,
  CalendarDay,
  CalendarPostItem,
  SocialTeamMember,
  DivisionChannelRow,
} from '@/constants/cmoData';
import { cmoService } from '@/services/cmoService';
import { smmService } from '@/services/smmService';
import { DatePickerModal } from '@/components/ui/DatePickerModal';
import { SmAnalyticsTab, SmmInsightsChartData, PlatformInsightsData } from '@/components/social-media/SmAnalyticsTab';

const getSafeAvatar = (url?: string) => {
  if (!url || url.includes('unsplash.com') || url.includes('pravatar.cc') || url.includes('dummy')) {
    return '/assets/avatars/starter-photo-profile.jpg';
  }
  return url;
};

export const CmoSocialMediaTabView: React.FC = () => {
  const router = useRouter();
  const [calendarView, setCalendarView] = useState<'weekly' | 'monthly'>('weekly');
  const [isDivisionAExpanded, setIsDivisionAExpanded] = useState<boolean>(true);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedDateObj, setSelectedDateObj] = useState<Date>(() => new Date());
  const [dateLabel, setDateLabel] = useState<string>(() => {
    const now = new Date();
    const day = now.getDate();
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    return `Today, ${day} ${months[now.getMonth()]} ${now.getFullYear()}`;
  });
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  const [kpis, setKpis] = useState<SocialMetric[]>([
    { title: 'TOTAL ENGAGEMENT RATE', value: '0%', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'TOTAL IMPRESSION RATE', value: '0%', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'TOTAL FOLLOWERS GROWTH RATE', value: '+0%', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'SCHEDULED POSTS', value: '0', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'OPEN INBOX', value: '0', subText: 'Loading...', subColor: 'text-gray-400' },
    { title: 'CHANNEL HEALTH', value: '0%', subText: 'Loading...', subColor: 'text-gray-400' },
  ]);
  const [calendar, setCalendar] = useState<CalendarDay[]>([]);
  const [teamMembers, setTeamMembers] = useState<SocialTeamMember[]>([]);
  const [divisionChannels, setDivisionChannels] = useState<DivisionChannelRow[]>([]);
  const [insightsChart, setInsightsChart] = useState<SmmInsightsChartData | null>(null);
  const [insightsByPlatform, setInsightsByPlatform] = useState<Record<string, PlatformInsightsData> | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics'>('overview');
  const [syncing, setSyncing] = useState(false);
  const [selectedCalendarPost, setSelectedCalendarPost] = useState<CalendarPostItem | null>(null);

  const loadSocialOverview = useCallback(async () => {
    const data = await cmoService.getSocialOverview(calendarView, selectedDate);
    if (!data) return;
    if (Array.isArray(data.kpis)) setKpis(data.kpis);
    if (data.insightsChart) setInsightsChart(data.insightsChart);
    if (data.insightsByPlatform) setInsightsByPlatform(data.insightsByPlatform);
    if (Array.isArray(data.calendar)) setCalendar(data.calendar);
    if (Array.isArray(data.teamCapacity)) setTeamMembers(data.teamCapacity);
    if (Array.isArray(data.divisionChannels)) setDivisionChannels(data.divisionChannels);
  }, [calendarView, selectedDate]);

  const handleSyncInsights = async () => {
    try {
      setSyncing(true);
      await smmService.syncAnalytics();
      await loadSocialOverview();
    } catch (err) {
      console.error('Sync insights failed:', err);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    loadSocialOverview();
  }, [loadSocialOverview]);

  const supervisorRow = divisionChannels[0];
  const memberRows = divisionChannels.slice(1);
  const onlineCount = teamMembers.filter((m) => m.status === 'Online').length;

  const handleApplyDate = (date: Date, formattedLabel: string, isoDate: string) => {
    setSelectedDate(isoDate);
    setSelectedDateObj(date);
    setDateLabel(formattedLabel);
  };

  const handleExportReport = () => {
    const csvHeaders = ["Channel", "Handle", "Owner", "Role", "Status"];
    const rows: (string | number)[][] = [];

    divisionChannels.forEach((row) => {
      row.channels.forEach((chan) => {
        rows.push([
          chan.channel,
          `"${chan.handle}"`,
          `"${row.member.name}"`,
          `"${row.member.role}"`,
          chan.connected ? "Connected" : "Not Connected",
        ]);
      });
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [csvHeaders.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `coo_social_operations_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Overview Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900">Your social operations, in focus</h2>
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
            <span>Export report</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
        </div>
      </div>

      {/* Sub-Tabs: Ringkasan | Analytics */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-2.5">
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

      {activeTab === 'analytics' ? (
        <SmAnalyticsTab
          insightsChart={insightsChart}
          insightsByPlatform={insightsByPlatform}
          onSync={handleSyncInsights}
          syncing={syncing}
        />
      ) : (
        <>
      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((metric: SocialMetric, idx: number) => (
          <div key={idx} className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
              {metric.title}
            </span>
            <div className="text-2xl font-bold text-gray-900 tracking-tight">
              {metric.value}
            </div>
            <span className={`text-xs font-medium block mt-1.5 ${metric.subColor || 'text-gray-500'}`}>
              {metric.subText}
            </span>
          </div>
        ))}
      </div>

      {/* Middle Grid: Weekly Schedule + Team Capacity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Content Schedule (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-gray-200 p-5 shadow-xs flex flex-col justify-between">
          <div>
            {/* Header with Switch & Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Your social operations, in focus</h3>
                <p className="text-xs text-gray-500 mt-0.5">This week&apos;s content across your connected channels</p>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Weekly/Monthly Segment */}
                <div className="flex items-center p-0.5 bg-gray-100 rounded-lg text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCalendarView('weekly')}
                    className={`px-3 py-1 rounded-md transition-all ${
                      calendarView === 'weekly'
                        ? 'bg-[#00A896] text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Weekly
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarView('monthly')}
                    className={`px-3 py-1 rounded-md transition-all ${
                      calendarView === 'monthly'
                        ? 'bg-[#00A896] text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Monthly
                  </button>
                </div>

                {/* Create & schedule post */}
                <button
                  type="button"
                  onClick={() => router.push('/social-media')}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  <span>+ Create &amp; schedule post</span>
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
        <div className="lg:col-span-4 bg-white rounded-xl border border-gray-200 p-5 shadow-xs flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">Team Capacity</h3>
            <p className="text-xs text-gray-500 mt-0.5">{onlineCount} online</p>
          </div>

          <div className="space-y-3 divide-y divide-gray-100 flex-1">
            {teamMembers.map((member) => (
              <div key={member.id} className="pt-3 first:pt-0 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src={getSafeAvatar(member.avatar)}
                    alt={member.name}
                    className="w-7 h-7 rounded-full object-cover border border-gray-200 shadow-2xs"
                  />
                  <span className="text-xs font-semibold text-gray-800">{member.name}</span>
                </div>

                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    member.status === 'Online'
                      ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                      : 'bg-gray-100 text-gray-500 border border-gray-200'
                  }`}
                >
                  {member.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
        </>
      )}

      {/* Modal Popup Date Picker */}
      <DatePickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        selectedDate={selectedDateObj}
        onApply={handleApplyDate}
      />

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
