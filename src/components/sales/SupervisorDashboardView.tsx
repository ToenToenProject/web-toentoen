"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  salesService,
  SalesOverviewCards,
  SalesMerchantItem,
  SalesFilterOption,
  SalesPaginationMeta,
} from '@/services/salesService';
import { SupervisorSalesMember } from '@/constants/salesSupervisorData';
import { RegisterMerchantModal } from './RegisterMerchantModal';
import { MerchantHistoryModal } from './MerchantHistoryModal';
import { ReassignMerchantModal } from './ReassignMerchantModal';
import { ReferralCodesModal } from './ReferralCodesModal';
import { ADMIN_TABLE_CLASSES, AdminPagination } from '@/components/admin/ui/AdminTable';
import { DatePickerModal } from '@/components/ui/DatePickerModal';
import { SalesTableRowSkeleton } from '@/components/ui/Skeleton';
import {
  Check,
  X,
  Clock,
  FileText,
  MessageSquare,
  Calendar,
  ChevronDown,
  Tag,
} from 'lucide-react';

interface SupervisorDashboardViewProps {
  onSelectStaff?: (staff: SupervisorSalesMember) => void;
}

const DEFAULT_OVERVIEW: SalesOverviewCards = {
  merchantAcquisition: {
    value: "0 / 25",
    todayCount: 0,
    dailyTarget: 25,
    achievementPct: 0,
    totalInvited: 0,
    label: "MERCHANT ACQUISITION",
    subtitle: "0% of daily target (25/day) • 0 total",
    trend: "0/25 today"
  },
  managedMerchants: {
    value: 0,
    label: "MANAGED MERCHANTS",
    subtitle: "+0 added this month",
    trend: "+0"
  },
  managedStores: {
    value: 0,
    label: "MANAGED STORES",
    subtitle: "0 open • 0 closed",
    trend: "0 open"
  },
  openStores: {
    value: 0,
    label: "OPEN STORES & RATE",
    subtitle: "0% store open rate • 0 active outlets",
    trend: "0%"
  },
  weeklyGoals: {
    value: "0%",
    numericValue: 0,
    label: "WEEKLY GOALS",
    subtitle: "0/0 stores achieved",
    trend: "0"
  },
  monthlyGoals: {
    value: "0%",
    numericValue: 0,
    label: "MONTHLY GOALS",
    subtitle: "0/0 stores achieved",
    trend: "0"
  },
  storeOpenRate: {
    value: "0%",
    numericValue: 0,
    label: "STORE OPEN RATE",
    subtitle: "● Live online now 0 active outlets",
    activeOutlets: 0
  },
  incentiveSummary: {
    achievedMonthlyStores: 0,
    achievedWeeklyStores: 0,
    estimatedIncentiveAmount: 0,
    formattedEstimatedIncentive: "Rp 0"
  }
};

export const SupervisorDashboardView: React.FC<SupervisorDashboardViewProps> = ({ onSelectStaff }) => {
  const [overview, setOverview] = useState<SalesOverviewCards>(DEFAULT_OVERVIEW);
  const [merchants, setMerchants] = useState<SalesMerchantItem[]>([]);
  const [salesOptions, setSalesOptions] = useState<SalesFilterOption[]>([]);
  const [selectedSalesIds, setSelectedSalesIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');
  const [selectedDate, setSelectedDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
  );
  const [selectedDateObj, setSelectedDateObj] = useState<Date>(() => new Date());
  const [dateLabel, setDateLabel] = useState<string>(() => {
    const now = new Date();
    const day = now.getDate();
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    return `Today, ${months[now.getMonth()]} ${day}, ${now.getFullYear()}`;
  });
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [serverPagination, setServerPagination] = useState<SalesPaginationMeta | null>(null);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [selectedHistoryMerchant, setSelectedHistoryMerchant] = useState<{ id: string; name: string } | null>(null);
  const [selectedReassignMerchant, setSelectedReassignMerchant] = useState<SalesMerchantItem | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  const [isExporting, setIsExporting] = useState(false);
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowFilterDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Retrieve sales checklist filter options
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const res = await salesService.getFilterOptions();
        if (res?.salesOptions && res.salesOptions.length > 0) {
          setSalesOptions(res.salesOptions);
        }
      } catch {
        // Baseline filter options fallback
      }
    };
    fetchOptions();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await salesService.getSalesDashboard({
        date: selectedDate,
        salesIds: selectedSalesIds.length > 0 ? selectedSalesIds.join(',') : undefined,
        status: statusFilter,
        search: debouncedSearch.trim() || undefined,
        limit: pageSize,
        page: currentPage,
      });

      if (res) {
        if (res.overview) setOverview(res.overview);
        if (Array.isArray(res.merchants)) setMerchants(res.merchants);
        if (res.pagination) {
          setServerPagination(res.pagination);
        } else {
          setServerPagination(null);
        }
        if (Array.isArray(res.filterSalesOptions) && res.filterSalesOptions.length > 0 && salesOptions.length === 0) {
          setSalesOptions(res.filterSalesOptions);
        }
      }
    } catch (err) {
      console.warn("Menggunakan data fallback untuk dashboard supervisor:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedSalesIds, statusFilter, debouncedSearch, pageSize, currentPage, salesOptions.length]);

  // Track previous filters to detect when page must be reset to 1
  const prevFiltersRef = useRef({
    selectedDate,
    statusFilter,
    selectedSalesIdsKey: selectedSalesIds.join(','),
    pageSize,
    debouncedSearch,
  });

  useEffect(() => {
    const currentSalesIdsKey = selectedSalesIds.join(',');
    const prev = prevFiltersRef.current;
    const filterChanged =
      prev.selectedDate !== selectedDate ||
      prev.statusFilter !== statusFilter ||
      prev.selectedSalesIdsKey !== currentSalesIdsKey ||
      prev.pageSize !== pageSize ||
      prev.debouncedSearch !== debouncedSearch;

    if (filterChanged) {
      prevFiltersRef.current = {
        selectedDate,
        statusFilter,
        selectedSalesIdsKey: currentSalesIdsKey,
        pageSize,
        debouncedSearch,
      };
      if (currentPage !== 1) {
        setCurrentPage(1);
        return;
      }
    }

    fetchDashboard();
  }, [selectedDate, statusFilter, selectedSalesIds, pageSize, currentPage, debouncedSearch, fetchDashboard]);

  const handleExportReport = async () => {
    try {
      setIsExporting(true);
      await salesService.exportReport(selectedDate, {
        salesIds: selectedSalesIds.length > 0 ? selectedSalesIds.join(',') : undefined,
        status: statusFilter,
        search: debouncedSearch.trim() || undefined,
      });
    } catch (err) {
      console.error("Export report failed:", err);
      alert("Failed to download sales report. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const toggleSalesFilter = (id: string) => {
    setSelectedSalesIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedSalesIds.length === salesOptions.length) {
      setSelectedSalesIds([]);
    } else {
      setSelectedSalesIds(salesOptions.map((m) => m.id));
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleToggleStoreStatus = async (merchantId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'Online' || currentStatus === 'OPEN' ? 'CLOSED' : 'OPEN';
    try {
      await salesService.updateStoreStatus(merchantId, nextStatus);
      setMerchants((prev) =>
        prev.map((m) =>
          m.id === merchantId || m.merchantId === merchantId
            ? { ...m, status: nextStatus === 'OPEN' ? 'Online' : 'Closed' }
            : m
        )
      );
    } catch (err: any) {
      alert(`Failed to update store status: ${err.message || 'Server error'}`);
    }
  };
  const isServerPaginated = Boolean(serverPagination);
  const totalCount = serverPagination?.total ?? (overview.managedMerchants?.value !== undefined && Number.isFinite(Number(overview.managedMerchants.value)) ? Number(overview.managedMerchants.value) : merchants.length);
  const totalPages = serverPagination?.totalPages ?? Math.max(1, Math.ceil(totalCount / pageSize));

  const displayedMerchants = useMemo(() => {
    let list = merchants;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((m) => {
        const item = m as any;
        const name = (item.merchantInvited?.name || item.merchantName || item.name || '').toLowerCase();
        const store = (item.store?.name || item.storeName || item.storeInfo?.name || '').toLowerCase();
        const cat = (item.store?.category || item.storeCategory || item.storeInfo?.category || '').toLowerCase();
        const sales = (item.assignedSales?.name || item.assignedSalesRep?.name || item.salesRepName || item.sales?.name || '').toLowerCase();
        const id = (item.merchantInvited?.id || item.merchantId || item.id || '').toLowerCase();
        const refCode = (item.referralCode || item.sales?.referralCode || '').toLowerCase();
        return (
          name.includes(q) ||
          store.includes(q) ||
          cat.includes(q) ||
          sales.includes(q) ||
          id.includes(q) ||
          refCode.includes(q)
        );
      });
    }
    if (isServerPaginated) {
      return list;
    }
    const start = (currentPage - 1) * pageSize;
    return list.slice(start, start + pageSize);
  }, [merchants, isServerPaginated, currentPage, pageSize, searchQuery]);
  const paginatedMerchants = displayedMerchants;

  const overviewCards = [
    {
      label: overview.merchantAcquisition?.label || 'MERCHANT ACQUISITION',
      value: overview.merchantAcquisition?.value ?? '0 / 25',
      subtitle: overview.merchantAcquisition?.subtitle || `0% of daily target (25/day) • ${overview.managedMerchants?.value ?? 0} total`,
      isHighlight: false,
    },
    {
      label: overview.managedMerchants?.label || 'MANAGED MERCHANTS',
      value: overview.managedMerchants?.value ?? 0,
      subtitle: overview.managedMerchants?.subtitle || '+0 added this month',
      isHighlight: false,
    },
    {
      label: overview.managedStores?.label || 'MANAGED STORES',
      value: overview.managedStores?.value ?? overview.managedMerchants?.value ?? 0,
      subtitle: overview.managedStores?.subtitle || `${overview.openStores?.value ?? 0} open`,
      isHighlight: false,
    },
    {
      label: 'OPEN STORES & RATE',
      value: `${overview.openStores?.value ?? 0} (${overview.storeOpenRate?.value ?? '0%'})`,
      subtitle: `${overview.storeOpenRate?.value ?? '0%'} store open rate • ${overview.openStores?.value ?? 0} active outlets`,
      isHighlight: true,
    },
    {
      label: overview.weeklyGoals?.label || 'WEEKLY GOALS',
      value: overview.weeklyGoals?.value ?? '0%',
      subtitle: overview.weeklyGoals?.subtitle || '0/0 stores achieved',
      isHighlight: false,
    },
    {
      label: overview.monthlyGoals?.label || 'MONTHLY GOALS',
      value: overview.monthlyGoals?.value ?? '0%',
      subtitle: overview.monthlyGoals?.subtitle || '0/0 stores achieved',
      isHighlight: false,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Unified Page Title & Single-Row Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 leading-tight">Dashboard</h1>
          <p className="text-xs text-gray-500 mt-0.5">Sales team performance &amp; merchant acquisition overview</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDatePickerOpen(true)}
            className="h-9 border border-gray-200 rounded-lg px-3 text-xs bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-teal-500/20 text-gray-700 font-semibold inline-flex items-center gap-2 transition-all shadow-2xs cursor-pointer group"
            title="Click to select date"
          >
            <svg className="w-3.5 h-3.5 text-teal-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>{dateLabel}</span>
            <svg className="w-3.5 h-3.5 text-gray-400 group-hover:text-gray-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setIsReferralModalOpen(true)}
            className="h-9 inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 text-xs font-semibold px-3 rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5 text-teal-600" />
            <span>Referral Codes</span>
          </button>

          <button
            type="button"
            onClick={handleExportReport}
            disabled={isExporting}
            className="h-9 border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-60 disabled:cursor-not-allowed text-gray-700 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title="Download sales team performance report (CSV)"
          >
            <svg className={`w-3.5 h-3.5 text-teal-600 ${isExporting ? 'animate-bounce' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>{isExporting ? 'Downloading...' : 'Export'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsRegisterOpen(true)}
            className="h-9 inline-flex items-center gap-1.5 bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold px-3.5 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            <span>Register New Store</span>
          </button>
        </div>
      </div>

      {/* SALES OPERATIONS OVERVIEW (Single Combined Card) */}
      <div className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-semibold text-gray-800 text-sm">Sales Operations Overview</h3>
        </div>

        {/* 6 Cards Overview (Compact 3x2) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {overviewCards.map((metric, idx) => (
            <div
              key={idx}
              className="border border-gray-200/90 rounded-xl px-4 py-3 flex flex-col justify-between bg-white hover:border-teal-300 hover:shadow-2xs transition-all"
            >
              <h4 className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
                {metric.label}
              </h4>
              <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums my-1">
                {metric.value}
              </div>
              <div className="text-[11.5px] text-gray-500 truncate">
                {metric.isHighlight ? (
                  <span className="text-emerald-600 font-semibold inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0 animate-pulse"></span>
                    <span className="truncate">{metric.subtitle?.replace(/^[●•\s]+/, '')}</span>
                  </span>
                ) : (
                  <span className="text-teal-700 font-semibold">{metric.subtitle}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 2: Team Capacity */}
      <section className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
        {/* Table Header Controls */}
        <div className="p-4 sm:p-5 border-b border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-gray-900 text-base">Team Capacity</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Team performance oversight, store reassignment, and daily goal fulfillment
            </p>
          </div>

          {/* Filter Controls Row */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Bar */}
            <div className="relative w-full sm:w-64">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                placeholder="Search merchant, store, sales rep..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-teal-500 bg-white shadow-2xs font-medium"
              />
            </div>

            {/* Filter Multi-Select Checklist Sales ("All Sales Reps") */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setShowFilterDropdown((prev) => !prev)}
                className="flex items-center gap-2 bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                <span>{selectedSalesIds.length > 0 ? `${selectedSalesIds.length} Sales Selected` : 'All Sales Reps'}</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Filter Checklist Popup */}
              {showFilterDropdown && (
                <div className="absolute right-0 sm:left-0 mt-2 w-72 bg-white border border-gray-200 rounded-2xl shadow-xl z-30 p-4 animate-in fade-in slide-in-from-top-1">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <span className="text-xs font-bold text-gray-900">Filter Sales Representatives</span>
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-[11px] font-semibold text-teal-600 hover:underline cursor-pointer"
                    >
                      {selectedSalesIds.length === salesOptions.length
                        ? 'Clear All'
                        : 'Select All'}
                    </button>
                  </div>

                  <div className="py-2 space-y-2 max-h-56 overflow-y-auto custom-scrollbar">
                    {salesOptions.length === 0 ? (
                      <p className="text-xs text-gray-400 py-2 text-center">Loading sales team options...</p>
                    ) : (
                      salesOptions.map((member) => (
                        <label
                          key={member.id}
                          className="flex items-center justify-between text-xs text-gray-700 hover:bg-teal-50/60 p-2 rounded-xl cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={selectedSalesIds.includes(member.id)}
                              onChange={() => toggleSalesFilter(member.id)}
                              className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-gray-300 cursor-pointer"
                            />
                            <div>
                              <span className="font-semibold text-gray-900 block leading-tight">{member.name}</span>
                              <span className="text-[10px] text-gray-400 font-mono">{member.workerId}</span>
                            </div>
                          </div>
                          <span className="text-[11px] text-teal-700 font-bold bg-teal-50 px-2 py-0.5 rounded-md">
                            {member.storeCount} Stores
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Status Filter */}
            <div className="flex bg-gray-100 p-1 rounded-lg text-xs font-semibold border border-gray-200">
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  statusFilter === 'ALL' ? 'bg-white text-gray-900 shadow-2xs font-bold' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('OPEN')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  statusFilter === 'OPEN' ? 'bg-emerald-600 text-white shadow-2xs font-bold' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Online
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('CLOSED')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  statusFilter === 'CLOSED' ? 'bg-rose-600 text-white shadow-2xs font-bold' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Closed
              </button>
            </div>
          </div>
        </div>

        {/* Table Container */}
        <div className="overflow-auto max-h-[calc(100vh-300px)] custom-scrollbar">
          <table className={`${ADMIN_TABLE_CLASSES.table} min-w-[950px]`}>
            <thead className={ADMIN_TABLE_CLASSES.thead}>
              <tr>
                <th className="py-3 px-4">Owner / Merchant</th>
                <th className="py-3 px-4">Store Name &amp; Category</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Monthly Goals</th>
                <th className="py-3 px-4 text-center">Weekly Goals</th>
                <th className="py-3 px-4 text-center">Daily Goals</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_CLASSES.tbody}>
              {loading ? (
                <SalesTableRowSkeleton count={Math.min(pageSize, 8)} />
              ) : displayedMerchants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No merchant data matches the selected filters.
                  </td>
                </tr>
              ) : (
                displayedMerchants.map((m) => {
                  const isExpanded = expandedId === m.id;
                  const daily = m.expandableDailySubColumns;
                  const isOnline = m.status === 'Online' || m.status === 'OPEN';

                  return (
                    <React.Fragment key={m.id}>
                      <tr className="hover:bg-gray-50/70 transition-colors">
                        {/* Merchant Invited */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-gray-900">{m.merchantInvited?.name || 'Merchant'}</div>
                          <div className="text-[11px] text-gray-400">ID: {m.merchantInvited?.id || m.merchantId || m.id}</div>
                        </td>

                        {/* Store Name & Category */}
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-gray-900">{m.store?.name || '-'}</div>
                          <div className="text-[11px] text-gray-500 font-medium">({m.store?.category || 'General'})</div>
                        </td>

                        {/* Store Status with Toggle */}
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStoreStatus(m.id, m.status)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-2xs transition-colors cursor-pointer"
                            title="Click to toggle store Open / Closed status"
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500' : 'bg-gray-400'}`}></span>
                            <span>{isOnline ? 'Online' : 'Closed'}</span>
                          </button>
                        </td>

                        {/* Monthly Goals */}
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${m.monthlyGoals === 'Achieved' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                            <span>{m.monthlyGoals === 'Achieved' ? 'Achieved' : 'Pending'}</span>
                          </span>
                        </td>

                        {/* Weekly Goals */}
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${m.weeklyGoals === 'Achieved' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                            <span>{m.weeklyGoals === 'Achieved' ? 'Achieved' : 'Pending'}</span>
                          </span>
                        </td>

                        {/* Daily Goals */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200/90 rounded-xl px-2 py-1 shadow-2xs">
                            <span
                              title={`Open Hours: ${daily?.minimumOpenHours?.value ?? 0} Hrs (Target ≥ 8 Hrs)`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                daily?.minimumOpenHours?.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200/70 text-gray-600'
                              }`}
                            >
                              <Clock className="w-3 h-3 text-current opacity-80" />
                              <span>{daily?.minimumOpenHours?.value ?? 0}h</span>
                            </span>
                            <span
                              title={`Posts: ${daily?.numberOfPostsToday?.value ?? 0} (Target ≥ 1 Post)`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                daily?.numberOfPostsToday?.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200/70 text-gray-600'
                              }`}
                            >
                              <FileText className="w-3 h-3 text-current opacity-80" />
                              <span>{daily?.numberOfPostsToday?.value ?? 0}p</span>
                            </span>
                            <span
                              title={`Signal Post Replies: ${daily?.signalPostReplyToday?.value ?? 0} (Target ≥ 3 Replies)`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                daily?.signalPostReplyToday?.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200/70 text-gray-600'
                              }`}
                            >
                              <MessageSquare className="w-3 h-3 text-current opacity-80" />
                              <span>{daily?.signalPostReplyToday?.value ?? 0}r</span>
                            </span>

                            {/* Subtle Daily Breakdown Toggle */}
                            <button
                              type="button"
                              onClick={() => toggleExpand(m.id)}
                              className={`ml-1 p-1 rounded-md transition-colors ${
                                isExpanded ? 'bg-teal-600 text-white' : 'text-gray-400 hover:text-teal-600 hover:bg-teal-50'
                              }`}
                              title={isExpanded ? 'Hide daily breakdown' : 'Show daily breakdown'}
                            >
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            </button>
                          </div>
                        </td>

                        {/* Actions: WA Follow-up, Reassign, 30D History */}
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {m.whatsappReminderUrl && (
                            <a
                              href={m.whatsappReminderUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium text-emerald-700 bg-white hover:bg-emerald-50 border border-emerald-200 shadow-2xs transition-colors"
                              title="Send reminder message to owner via WhatsApp"
                            >
                              <span>WA</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedReassignMerchant(m)}
                            className={ADMIN_TABLE_CLASSES.actionBtn}
                            title="Reassign store to another sales rep"
                          >
                            Reassign
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedHistoryMerchant({ id: m.id, name: m.store?.name || m.merchantInvited?.name })}
                            className={ADMIN_TABLE_CLASSES.actionBtn}
                            title="View 30-day compliance history"
                          >
                            30D History
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Daily Sub-Columns */}
                      {isExpanded && daily && (
                        <tr className="bg-teal-50/20">
                          <td colSpan={7} className="p-4">
                            <div className="border border-teal-200/70 rounded-2xl p-4 bg-white shadow-xs max-w-3xl mx-auto">
                              <div className="flex items-center justify-between pb-2 mb-3 border-b border-gray-100">
                                <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                                  <Calendar className="w-4 h-4 text-teal-600" />
                                  <span>Daily Compliance Breakdown: {m.store?.name}</span>
                                </span>
                                <span className="text-[10px] text-gray-400 font-mono">
                                  {daily.date || selectedDate}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {/* Minimum Open Hours */}
                                <div className="text-center p-3 rounded-xl bg-gray-50/80 border border-gray-100">
                                  <p className="text-[11px] text-gray-500 font-medium flex items-center justify-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                                    <span>Open Hours (Target ≥ 8 Hrs)</span>
                                  </p>
                                  <div className={`flex items-center justify-center gap-1.5 text-sm font-black mt-1.5 ${daily.minimumOpenHours.passed ? 'text-emerald-600' : 'text-rose-500'}`}>
                                    <span>{daily.minimumOpenHours.value} Hrs</span>
                                    {daily.minimumOpenHours.passed ? (
                                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                                    ) : (
                                      <X className="w-4 h-4 text-rose-500 shrink-0" />
                                    )}
                                  </div>
                                </div>

                                {/* Number of Posts Today */}
                                <div className="text-center p-3 rounded-xl bg-gray-50/80 border border-gray-100">
                                  <p className="text-[11px] text-gray-500 font-medium flex items-center justify-center gap-1">
                                    <FileText className="w-3.5 h-3.5 text-gray-400" />
                                    <span>Posts (Target ≥ 1 Post)</span>
                                  </p>
                                  <div className={`flex items-center justify-center gap-1.5 text-sm font-black mt-1.5 ${daily.numberOfPostsToday.passed ? 'text-emerald-600' : 'text-rose-500'}`}>
                                    <span>{daily.numberOfPostsToday.value} Post</span>
                                    {daily.numberOfPostsToday.passed ? (
                                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                                    ) : (
                                      <X className="w-4 h-4 text-rose-500 shrink-0" />
                                    )}
                                  </div>
                                </div>

                                {/* Signal Post Reply */}
                                <div className="text-center p-3 rounded-xl bg-gray-50/80 border border-gray-100">
                                  <p className="text-[11px] text-gray-500 font-medium flex items-center justify-center gap-1">
                                    <MessageSquare className="w-3.5 h-3.5 text-gray-400" />
                                    <span>Signal Post Replies (Target ≥ 3)</span>
                                  </p>
                                  <div className={`flex items-center justify-center gap-1.5 text-sm font-black mt-1.5 ${daily.signalPostReplyToday.passed ? 'text-emerald-600' : 'text-rose-500'}`}>
                                    <span>{daily.signalPostReplyToday.value} / 3</span>
                                    {daily.signalPostReplyToday.passed ? (
                                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                                    ) : (
                                      <X className="w-4 h-4 text-rose-500 shrink-0" />
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-gray-200/80 bg-gray-50/70">
          <AdminPagination
            page={currentPage}
            limit={pageSize}
            total={totalCount}
            totalPages={totalPages}
            itemCount={merchants.length}
            loading={loading}
            onPageChange={setCurrentPage}
            onLimitChange={(newVal) => {
              setPageSize(newVal);
              setCurrentPage(1);
            }}
          />
        </div>
      </section>

      {/* Modal Registrasi Merchant Baru */}
      <RegisterMerchantModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        onSuccess={fetchDashboard}
        defaultReferralCode="SS01"
      />

      {/* Modal Riwayat 30 Hari */}
      <MerchantHistoryModal
        isOpen={!!selectedHistoryMerchant}
        merchantId={selectedHistoryMerchant?.id || null}
        storeName={selectedHistoryMerchant?.name}
        onClose={() => setSelectedHistoryMerchant(null)}
      />

      {/* Modal Pindahkan Binaan Toko (Reassign) */}
      <ReassignMerchantModal
        isOpen={!!selectedReassignMerchant}
        merchantId={selectedReassignMerchant?.id || null}
        merchantName={selectedReassignMerchant?.merchantInvited?.name}
        storeName={selectedReassignMerchant?.store?.name}
        currentSalesName={selectedReassignMerchant?.salesRep || selectedReassignMerchant?.assignedSales?.name}
        salesOptions={salesOptions}
        onClose={() => setSelectedReassignMerchant(null)}
        onSuccess={fetchDashboard}
      />

      {/* Modal Kode Referral & Tracking */}
      <ReferralCodesModal
        open={isReferralModalOpen}
        onClose={() => setIsReferralModalOpen(false)}
        salesReps={salesOptions.map((s) => ({
          id: s.id,
          name: s.name,
          workerId: (s as any).workerId,
        }))}
      />

      {/* Modal Popup Kalender (DatePickerModal) */}
      <DatePickerModal
        isOpen={isDatePickerOpen}
        onClose={() => setIsDatePickerOpen(false)}
        selectedDate={selectedDateObj}
        onApply={(date, formattedLabel, isoDate) => {
          setSelectedDateObj(date);
          setDateLabel(formattedLabel);
          setSelectedDate(isoDate);
          setIsDatePickerOpen(false);
        }}
      />
    </div>
  );
};
