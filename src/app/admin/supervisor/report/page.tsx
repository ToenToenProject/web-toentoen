"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { adminService } from '@/services/adminService';
import { adminApi, type ReportTargetContext } from '@/constants/api/admin/report';
import { ReportTargetContextCard, type ReferenceTarget } from '@/components/admin/report/ReportTargetContextCard';
import { MerchantDetailModal } from '@/components/admin/merchants/MerchantDetailModal';
import { KanbanCardSkeleton, KycTableRowSkeleton } from '@/components/ui/Skeleton';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { useAuth } from '@/context/AuthContext';
import { isZulhanAccount } from '@/hooks/usePermission';
import { ADMIN_TABLE_CLASSES, AdminPagination } from '@/components/admin/ui/AdminTable';
import { getOpsSocket } from '@/lib/socket';
import { CLevelCategoryManagerModal } from '@/components/admin/report/CLevelCategoryManagerModal';
import { Folder, FolderOpen, FilePlus2, FolderPlus, Trash2, Settings2 } from 'lucide-react';
import {
  FlagDotBadge,
  FlagFilterChips,
  FlagSelectorPopover,
} from '@/components/admin/common/PriorityFlagControl';
import { CaseAssignmentBar } from '@/components/admin/common/CaseAssignmentBar';
import { ConfirmSolveModal } from '@/components/admin/common/ConfirmSolveModal';
import {
  getPriorityFlagMeta,
  normalizePriorityFlag,
  type PriorityFlag,
  type PriorityFlagMeta,
} from '@/constants/api/admin/priorityFlag';

const STARTER_AVATAR = '/assets/avatars/starter-photo-profile.jpg';

const getSafeAvatar = (url?: string | null) => {
  if (!url || url.includes('unsplash.com') || url.includes('pravatar.cc')) {
    return STARTER_AVATAR;
  }
  return url;
};

const FLAG_RANK: Record<PriorityFlag, number> = {
  RED: 3,
  YELLOW: 2,
  GREEN: 1,
};

const fallbackSidebarMenus = [
  {
    title: "Merchant / Business",
    items: ["Fraud / Scam", "Fake Business", "Illegal Products", "Non-responsive Merchant"]
  },
  {
    title: "Products & Listings",
    items: ["Counterfeit / KW", "Prohibited Items", "Misleading Specification", "Expired Goods"]
  },
  {
    title: "Social Posts",
    items: ["Spam", "Hate Speech", "Inappropriate Media", "Copyright Infringement"]
  },
  {
    title: "Reviews & Ratings",
    items: ["Defamation", "Fake Reviews", "Offensive Language", "Competitor Sabotage"]
  },
  {
    title: "Post Comments",
    items: ["Harassment", "Spam Links / Phishing", "Threats", "Profanity"]
  }
];

interface BoardItem {
  id: string;
  rawId: string;
  statusGroup: 'unsolved' | 'pending' | 'solved';
  assignedTo: string;
  assignedStaffName: string;
  name: string;
  email: string;
  role: string;
  isVip: boolean;
  issue: string;
  targetName?: string;
  category: string;
  subcategory: string;
  type: 'report' | 'ticket';
  evidence: string[];
  adminNote?: string | null;
  time: string;
  avatar: string;
  duration: string;
  flag: unknown;
  flagMeta: PriorityFlagMeta;
}

const DEFAULT_CATEGORIES = [
  { cat: "Merchant / Business", sub: "Fraud / Scam", type: "report" as const },
  { cat: "Merchant / Business", sub: "Fake Business", type: "report" as const },
  { cat: "Products & Listings", sub: "Counterfeit / KW", type: "ticket" as const },
  { cat: "Social Posts", sub: "Spam", type: "report" as const },
  { cat: "Reviews & Ratings", sub: "Fake Reviews", type: "report" as const },
  { cat: "Post Comments", sub: "Harassment", type: "ticket" as const }
];

function parseBoardColumns(cols: any): BoardItem[] {
  const mapped: BoardItem[] = [];
  const parseCol = (items: any[], group: 'unsolved' | 'pending' | 'solved') => {
    if (!Array.isArray(items)) return;
    items.forEach((item: any, idx: number) => {
      const def = DEFAULT_CATEGORIES[(idx + (group === 'pending' ? 1 : group === 'solved' ? 2 : 0)) % DEFAULT_CATEGORIES.length];
      const assignedId = item.assignment?.owner_user_id || item.assigned_staff?.id || item.assignedTo || item.assigned_to || 'UNASSIGNED';
      const assignedName = item.assignment?.owner_name || item.assigned_staff?.name || item.assignedStaffName || item.assigned_staff_name || 'Unassigned';
      const reporterName = item.reporter?.name || item.customerName || item.reporterName || item.customer?.name || 'Customer';
      const reporterAvatar = getSafeAvatar(item.reporter?.avatar_url || item.avatar || item.customer?.avatar);
      const rawIssueText = item.description || item.reason || item.issue || item.subject || 'User Report';
      const issueText =
        typeof rawIssueText === 'string' && rawIssueText.startsWith('enc::')
          ? (item.reason || item.subject || 'Encrypted message')
          : rawIssueText;
      const rawType = (item.type || (item.report_code ? 'report' : def.type)).toLowerCase();
      const finalType: 'report' | 'ticket' = rawType === 'support_ticket' || rawType === 'ticket' ? 'ticket' : 'report';
      const rawApiId = item.ticket_id || item.report_id || item.report_code || item.id;
      const ticketCode = rawApiId
        ? (String(rawApiId).startsWith('#') ? String(rawApiId) : `#${rawApiId}`)
        : `#${finalType === 'ticket' ? 'TCK' : 'RPT'}-${group.toUpperCase().slice(0, 2)}-${100 + idx}`;

      mapped.push({
        id: ticketCode,
        rawId: String(rawApiId || ticketCode),
        statusGroup: group,
        assignedTo: String(assignedId),
        assignedStaffName: String(assignedName),
        name: String(reporterName),
        email: String(item.reporter?.email || item.customer?.email || ''),
        role: item.target_type === 'business' ? '(Merchant)' : (item.role || '(User)'),
        isVip: Boolean(item.is_vip || item.isVip || item.tier === 'VIP' || item.reporter?.is_vip || item.reporter?.tier === 'VIP' || item.priority === 'VIP'),
        issue: String(issueText),
        targetName: item.target_name,
        category: String(item.category || item.reportCategory || item.parent_category || def.cat),
        subcategory: String(item.subcategory || item.sub_category || item.reason || def.sub),
        type: finalType,
        evidence: Array.isArray(item.evidence) ? item.evidence : [],
        adminNote: item.admin_note || item.resolution_note || null,
        time: item.elapsed_time || item.time || (item.created_at || item.createdAt ? new Date(item.created_at || item.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '10.00'),
        avatar: reporterAvatar,
        duration: String(item.elapsed_time || item.duration || '10m'),
        flag: item.flag,
        flagMeta: normalizePriorityFlag(item.flag, item.flag_meta),
        assignment: item.assignment || null,
        pending_transfer: item.pending_transfer || null,
        is_taken_over_readonly: Boolean(item.is_taken_over_readonly),
        taken_over_badge: item.taken_over_badge || null,
        can_reply: item.can_reply !== false,
        can_claim: Boolean(item.can_claim),
        can_transfer: Boolean(item.can_transfer),
        can_take_over: Boolean(item.can_take_over),
      } as any);
    });
  };

  parseCol(cols?.unsolved, 'unsolved');
  parseCol(cols?.pending, 'pending');
  parseCol(cols?.solved, 'solved');
  return mapped;
}

function SupervisorReportContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const isCLevel =
    isZulhanAccount(user) ||
    ['C_LEVEL', 'CEO', 'COO'].includes(String(user?.role || '').toUpperCase());
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [inlineAddTarget, setInlineAddTarget] = useState<string | null>(null);
  const [inlineAddName, setInlineAddName] = useState('');
  const [inlineAddFlag, setInlineAddFlag] = useState<'GREEN' | 'YELLOW' | 'RED'>('GREEN');
  const [inlineSaving, setInlineSaving] = useState(false);
  const [ticketCategories, setTicketCategories] = useState<Array<{ id: string; name: string; isCustom?: boolean }>>([
    { id: 'tck_cat_1', name: 'Kendala Transaksi' },
    { id: 'tck_cat_2', name: 'Pesanan & Layanan' },
    { id: 'tck_cat_3', name: 'Akun & Keamanan' },
    { id: 'tck_cat_4', name: 'Lainnya' },
  ]);
  const [customCategoryMap, setCustomCategoryMap] = useState<Record<string, string>>({});
  const queryReportId = searchParams.get('id') || searchParams.get('reportId');
  const queryTab = searchParams.get('tab');

  const [tickets, setTickets] = useState<BoardItem[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [sidebarMenus, setSidebarMenus] = useState<Array<{ title: string; key?: string; folderId?: string; isCustomFolder?: boolean; items: string[] }>>(fallbackSidebarMenus);
  const [loading, setLoading] = useState(true);
  const [previewAttachmentUrl, setPreviewAttachmentUrl] = useState<string | null>(null);
  const [previewLoadError, setPreviewLoadError] = useState(false);
  const [failedThumbnails, setFailedThumbnails] = useState<Record<string, boolean>>({});

  // Navigation & View Mode (Table Queue only — Kanban removed)
  const [headerTab, setHeaderTab] = useState<'REPORT' | 'TICKET'>('REPORT');
  const [statusTab, setStatusTab] = useState<'all' | 'unsolved' | 'pending' | 'solved'>('unsolved');
  const [activeReportContext, setActiveReportContext] = useState<ReportTargetContext | null>(null);
  const [resolveRelatedReports, setResolveRelatedReports] = useState(true);

  // Filters, Search, Sort & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<any | null>(null);
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [showStaffDropdown, setShowStaffDropdown] = useState(false);
  const [flagFilter, setFlagFilter] = useState<'all' | PriorityFlag>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'default'>('priority');
  const [expandedMenu, setExpandedMenu] = useState<string>('Merchant / Business');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Selection & Bulk Actions
  const [selectedTicket, setSelectedTicket] = useState<BoardItem | null>(null);
  const [merchantModalTarget, setMerchantModalTarget] = useState<ReferenceTarget | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Resolution Note & Action State
  const [notesInput, setNotesInput] = useState('');
  const [notesError, setNotesError] = useState<string | null>(null);
  const [actionTaken, setActionTaken] = useState('resolved');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [pendingSolveAction, setPendingSolveAction] = useState<'Solve' | 'Decline' | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const refreshCategories = useCallback(async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token && token.startsWith('ey') ? { Authorization: `Bearer ${token}` } : {}),
    };

    const [catRes, masterRes] = await Promise.allSettled([
      adminApi.getReportCategories(),
      fetch('/api/proxy/master-categories', { credentials: 'include', headers }).then((r) => r.json()),
    ]);

    if (catRes.status === 'fulfilled' && Array.isArray(catRes.value?.data)) {
      const cats = catRes.value.data.filter((c: any) => c.key !== 'all');
      if (cats.length > 0) {
        setSidebarMenus(
          cats.map((c: any) => ({
            title: c.label || c.key,
            key: c.key,
            folderId: c.folderId,
            isCustomFolder: Boolean(c.isCustomFolder),
            items: Array.isArray(c.subcategories) ? c.subcategories : [c.label],
          }))
        );
      }
    }

    if (masterRes.status === 'fulfilled' && Array.isArray(masterRes.value?.data)) {
      const customRows = masterRes.value.data;
      const map: Record<string, string> = {};
      const customTicketItems: Array<{ id: string; name: string; isCustom?: boolean }> = [];
      for (const row of customRows) {
        if (row.type === 'REPORT' && row.target_type && row.name) {
          map[`${String(row.target_type).toLowerCase()}:${String(row.name).toLowerCase()}`] = row.id;
        } else if (row.type === 'SUPPORT_TICKET' && row.name) {
          map[`ticket:${String(row.name).toLowerCase()}`] = row.id;
          customTicketItems.push({ id: row.id, name: row.name, isCustom: true });
        }
      }
      setCustomCategoryMap(map);
      setTicketCategories((prev) => {
        const defaults = [
          { id: 'tck_cat_1', name: 'Kendala Transaksi' },
          { id: 'tck_cat_2', name: 'Pesanan & Layanan' },
          { id: 'tck_cat_3', name: 'Akun & Keamanan' },
          { id: 'tck_cat_4', name: 'Lainnya' },
        ];
        const seen = new Set(defaults.map((d) => d.name.toLowerCase()));
        const merged = [...defaults];
        for (const c of customTicketItems) {
          if (!seen.has(c.name.toLowerCase())) {
            seen.add(c.name.toLowerCase());
            merged.push(c);
          }
        }
        return merged.length > 0 ? merged : prev;
      });
    }
  }, []);

  const getTargetTypeFromMenuTitle = (title: string): 'business' | 'product' | 'post' | 'review' | 'comment' => {
    const t = title.toLowerCase();
    if (t.includes('product')) return 'product';
    if (t.includes('post') && !t.includes('comment')) return 'post';
    if (t.includes('review')) return 'review';
    if (t.includes('comment')) return 'comment';
    return 'business';
  };

  const handleInlineCreateCategory = async (
    kind: 'REPORT' | 'SUPPORT_TICKET' | 'REPORT_FOLDER' | 'TICKET_FOLDER',
    targetType?: string
  ) => {
    const trimmed = inlineAddName.trim();
    if (trimmed.length < 2 || inlineSaving) return;
    setInlineSaving(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const res = await fetch('/api/proxy/master-categories', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token && token.startsWith('ey') ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          type: kind,
          ...(kind === 'REPORT' ? { target_type: targetType } : {}),
          name: trimmed,
          default_priority_flag: inlineAddFlag,
        }),
      });
      if (res.ok) {
        setInlineAddName('');
        setInlineAddTarget(null);
        await refreshCategories();
      }
    } finally {
      setInlineSaving(false);
    }
  };

  const handleInlineDeleteCategory = async (catId: string) => {
    if (!catId || inlineSaving) return;
    setInlineSaving(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      await fetch(`/api/proxy/master-categories/${encodeURIComponent(catId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token && token.startsWith('ey') ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      await refreshCategories();
    } finally {
      setInlineSaving(false);
    }
  };

  const refetchBoard = useCallback(async () => {
    const boardRes = await adminApi.getKanbanBoard().catch(() => null);
    if (!boardRes?.data?.columns) return;
    const refreshed = parseBoardColumns(boardRes.data.columns);
    setTickets(refreshed);
    setSelectedTicket((prev) =>
      prev ? refreshed.find((r) => r.rawId === prev.rawId || r.id === prev.id) || prev : null
    );
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      try {
        setLoading(true);
        const [boardRes, catRes, staffRes, evalRes] = await Promise.allSettled([
          adminApi.getKanbanBoard(),
          adminApi.getReportCategories(),
          adminApi.getAdminStaff('ALL'),
          adminService.getSupervisorEvaluations(),
        ]);

        if (!isMounted) return;

        if (staffRes.status === 'fulfilled' && Array.isArray(staffRes.value) && staffRes.value.length > 0) {
          setStaffList(
            staffRes.value.map((s: any, idx: number) => ({
              id: s.id || s.worker_id || `ADM-${101 + idx}`,
              name: s.name || 'Staff Admin',
              role: s.role || 'Staff Admin - Tier 1',
              avatar: getSafeAvatar(s.avatar || s.avatar_url),
            }))
          );
        } else if (evalRes.status === 'fulfilled' && evalRes.value?.evaluations?.length) {
          setStaffList(
            evalRes.value.evaluations.map((e, idx) => ({
              id: e.agentId || `SA-${idx + 1}`,
              name: e.agentName || 'Staff Admin',
              role: `Staff Admin - ${e.slaBreaches === 0 ? 'Tier 1' : 'Tier 2'}`,
              avatar: STARTER_AVATAR,
            }))
          );
        } else {
          setStaffList([
            { id: 'ADM-101', name: 'Budi Santoso', role: 'Staff Admin - Tier 1', avatar: STARTER_AVATAR },
            { id: 'ADM-102', name: 'Citra Amelia', role: 'Staff Admin - Tier 2', avatar: STARTER_AVATAR },
          ]);
        }

        if (catRes.status === 'fulfilled' && Array.isArray(catRes.value?.data)) {
          const cats = catRes.value.data.filter((c: any) => c.key !== 'all');
          if (cats.length > 0) {
            const mappedMenus = cats.map((c: any) => ({
              title: c.label || c.key,
              items: Array.isArray(c.subcategories) ? c.subcategories : [c.label],
            }));
            setSidebarMenus(mappedMenus);
            if (mappedMenus[0]) setExpandedMenu(mappedMenus[0].title);
          }
        }
        refreshCategories().catch(() => {});

        if (boardRes.status === 'fulfilled' && boardRes.value?.data?.columns) {
          const mappedTickets = parseBoardColumns(boardRes.value.data.columns);
          setTickets(mappedTickets);

          if (queryTab?.toLowerCase() === 'ticket' || (queryReportId && queryReportId.replace(/^#+/, '').toUpperCase().startsWith('TCK-'))) {
            setHeaderTab('TICKET');
          } else if (queryTab?.toLowerCase() === 'report') {
            setHeaderTab('REPORT');
          }

          if (queryReportId) {
            const cleanQ = queryReportId.replace(/^#+/, '').toLowerCase();
            const match = mappedTickets.find((t) => {
              const rawId = t.rawId.replace(/^#+/, '').toLowerCase();
              const id = t.id.replace(/^#+/, '').toLowerCase();
              return rawId === cleanQ || id === cleanQ || rawId.includes(cleanQ) || cleanQ.includes(rawId);
            });
            if (match) {
              setSelectedTicket(match);
              setHeaderTab(match.type === 'ticket' ? 'TICKET' : 'REPORT');
              setStatusTab(match.statusGroup);
            }
          }
        } else {
          setTickets([]);
        }
      } catch (err) {
        console.error('Failed to load supervisor report board', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, [queryReportId]);

  // Real-time Socket.io listeners
  useEffect(() => {
    const socket = getOpsSocket();
    if (!socket.connected) socket.connect();

    const handleBoardUpdated = () => {
      refetchBoard();
    };

    const handleReportFlagUpdated = (payload: {
      report_id?: string;
      flag?: string;
      flag_meta?: any;
      action?: string;
    }) => {
      if (!payload?.report_id || payload?.action !== 'flag_changed') return;
      const nextMeta = normalizePriorityFlag(payload.flag, payload.flag_meta);
      setTickets((prev) =>
        prev.map((t) =>
          t.rawId === payload.report_id || t.id.replace('#', '') === payload.report_id
            ? { ...t, flag: nextMeta.level, flagMeta: nextMeta }
            : t
        )
      );
      setSelectedTicket((prev) =>
        prev && (prev.rawId === payload.report_id || prev.id.replace('#', '') === payload.report_id)
          ? { ...prev, flag: nextMeta.level, flagMeta: nextMeta }
          : prev
      );
    };

    const handleCategoriesUpdated = () => {
      refreshCategories().catch(() => {});
    };

    socket.on('reports:board_updated', handleBoardUpdated);
    socket.on('reports:updated', handleReportFlagUpdated);
    socket.on('case:assignment_changed', refetchBoard);
    socket.on('categories:updated', handleCategoriesUpdated);
    return () => {
      socket.off('reports:board_updated', handleBoardUpdated);
      socket.off('reports:updated', handleReportFlagUpdated);
      socket.off('case:assignment_changed', refetchBoard);
      socket.off('categories:updated', handleCategoriesUpdated);
    };
  }, [refetchBoard, refreshCategories]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowStaffDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const combinedStaffList = useMemo(() => {
    const map = new Map<string, any>();
    staffList.forEach((s) => map.set(s.id, s));
    tickets.forEach((t) => {
      if (t.assignedStaffName && !map.has(t.assignedTo)) {
        map.set(t.assignedTo, {
          id: t.assignedTo,
          name: t.assignedStaffName,
          role: 'Staff Admin',
          avatar: getSafeAvatar(t.avatar),
        });
      }
    });
    return Array.from(map.values());
  }, [staffList, tickets]);

  const reportCategoryBaseCount = useMemo(() => {
    let result = tickets.filter((t) => t.type === 'report');
    if (selectedStaff) {
      result = result.filter(
        (t) =>
          t.assignedTo === selectedStaff.id ||
          (t.assignedStaffName &&
            selectedStaff.name &&
            t.assignedStaffName.toLowerCase().includes(selectedStaff.name.toLowerCase()))
      );
    }
    if (flagFilter !== 'all') {
      result = result.filter((t) => t.flagMeta.level === flagFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.rawId.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.issue.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.targetName && t.targetName.toLowerCase().includes(q))
      );
    }
    return result.length;
  }, [tickets, selectedStaff, flagFilter, searchQuery]);

  // Base filtered items (before statusTab)
  const filteredBase = useMemo(() => {
    let result = tickets.filter((t) => (headerTab === 'REPORT' ? t.type === 'report' : t.type === 'ticket'));

    if (selectedStaff) {
      result = result.filter(
        (t) =>
          t.assignedTo === selectedStaff.id ||
          (t.assignedStaffName &&
            selectedStaff.name &&
            t.assignedStaffName.toLowerCase().includes(selectedStaff.name.toLowerCase()))
      );
    }

    const matchesTicketCategory = (
      t: { category: string; subcategory: string; issue: string },
      rawTarget: string
    ) => {
      const target = rawTarget.trim().toLowerCase();
      if (!target) return false;
      const sub = (t.subcategory || '').trim().toLowerCase();
      const cat = (t.category || '').trim().toLowerCase();
      if (sub) return sub === target || cat === target;
      return cat === target || (t.issue || '').trim().toLowerCase() === target;
    };

    if (activeCategory && activeCategory !== 'ALL' && activeCategory !== 'All Reports') {
      result = result.filter((t) => matchesTicketCategory(t, activeCategory));
    }

    if (flagFilter !== 'all') {
      result = result.filter((t) => t.flagMeta.level === flagFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.rawId.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.issue.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.targetName && t.targetName.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'priority') {
      result = [...result].sort((a, b) => {
        const rankDiff = FLAG_RANK[b.flagMeta.level] - FLAG_RANK[a.flagMeta.level];
        if (rankDiff !== 0) return rankDiff;
        return Number(b.isVip) - Number(a.isVip);
      });
    }

    return result;
  }, [tickets, headerTab, selectedStaff, activeCategory, flagFilter, searchQuery, sortBy]);

  const unsolvedTickets = useMemo(() => filteredBase.filter((t) => t.statusGroup === 'unsolved'), [filteredBase]);
  const pendingTickets = useMemo(() => filteredBase.filter((t) => t.statusGroup === 'pending'), [filteredBase]);
  const solvedTickets = useMemo(() => filteredBase.filter((t) => t.statusGroup === 'solved'), [filteredBase]);

  // Table view items filtered by statusTab + ordered: Pending (unsolved) -> In Progress (pending) -> Solved (solved)
  const tableItems = useMemo(() => {
    const STATUS_RANK: Record<BoardItem['statusGroup'], number> = {
      unsolved: 0,
      pending: 1,
      solved: 2,
    };
    const base =
      statusTab === 'all'
        ? filteredBase
        : filteredBase.filter((t) => t.statusGroup === statusTab);

    return [...base].sort((a, b) => STATUS_RANK[a.statusGroup] - STATUS_RANK[b.statusGroup]);
  }, [filteredBase, statusTab]);

  const totalPages = Math.max(1, Math.ceil(tableItems.length / pageSize));
  const paginatedTableItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return tableItems.slice(start, start + pageSize);
  }, [tableItems, page, pageSize]);

  useEffect(() => {
    setPage(1);
    setCheckedIds([]);
  }, [headerTab, statusTab, flagFilter, activeCategory, selectedStaff, searchQuery]);

  const handleSelectTicket = (ticket: BoardItem) => {
    setSelectedTicket(ticket);
    setNotesInput('');
    setNotesError(null);
  };

  const executeAction = async (actionName: 'InProgress' | 'Solve' | 'Decline') => {
    if (!selectedTicket || submittingAction) return;
    const trimmedNote = notesInput.trim();
    if (!trimmedNote) {
      setNotesError('A note for the user is required before processing the report.');
      return;
    }
    setNotesError(null);
    const targetId = selectedTicket.rawId || selectedTicket.id.replace('#', '');
    const decision: 'pending' | 'agree' | 'decline' =
      actionName === 'InProgress' ? 'pending' : actionName === 'Solve' ? 'agree' : 'decline';
    const nextGroup: 'pending' | 'solved' = actionName === 'InProgress' ? 'pending' : 'solved';

    setSubmittingAction(true);
    try {
      await adminApi.postAdjudication(
        targetId,
        decision,
        trimmedNote,
        decision === 'agree'
          ? selectedTicket.type === 'ticket'
            ? 'resolved'
            : actionTaken
          : undefined,
        decision === 'agree' && selectedTicket.type !== 'ticket' ? resolveRelatedReports : false
      );
      setPendingSolveAction(null);
      setNotesInput('');
      setTickets((prev) =>
        prev.map((t) => (t.id === selectedTicket.id ? { ...t, statusGroup: nextGroup } : t))
      );
      setSelectedTicket((prev) => (prev ? { ...prev, statusGroup: nextGroup } : prev));
      await refetchBoard();
    } catch (err: any) {
      alert(`Failed to update status: ${err?.message || 'Server error'}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleAction = async (actionName: 'InProgress' | 'Solve' | 'Decline') => {
    if (!selectedTicket || submittingAction) return;
    if (!notesInput.trim()) {
      setNotesError('A note for the user is required before processing the report.');
      return;
    }
    setNotesError(null);
    if (actionName === 'Solve' || actionName === 'Decline') {
      setPendingSolveAction(actionName);
      return;
    }
    await executeAction(actionName);
  };

  const handleBulkAction = async (decision: 'pending' | 'agree' | 'decline') => {
    if (checkedIds.length === 0 || bulkProcessing) return;
    const bulkNote = window.prompt('Enter a note for the user (required):')?.trim();
    if (!bulkNote) return;
    setBulkProcessing(true);
    try {
      await Promise.allSettled(
        checkedIds.map((rawId) =>
          adminApi.postAdjudication(
            rawId,
            decision,
            bulkNote,
            decision === 'agree' ? 'resolved' : undefined
          )
        )
      );
      setCheckedIds([]);
      await refetchBoard();
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleSetPriority = async (nextFlag: PriorityFlag, targetItem?: BoardItem) => {
    const item = targetItem || selectedTicket;
    if (!item) return;
    const targetId = item.rawId || item.id.replace('#', '');
    const prevMeta = item.flagMeta;
    const nextMeta = getPriorityFlagMeta(nextFlag);

    setTickets((prev) =>
      prev.map((t) => (t.id === item.id ? { ...t, flag: nextFlag, flagMeta: nextMeta } : t))
    );
    if (selectedTicket?.id === item.id) {
      setSelectedTicket((prev) => (prev ? { ...prev, flag: nextFlag, flagMeta: nextMeta } : prev));
    }

    try {
      await adminApi.updateReportFlag(targetId, nextFlag);
    } catch (err: any) {
      setTickets((prev) =>
        prev.map((t) => (t.id === item.id ? { ...t, flag: prevMeta.level, flagMeta: prevMeta } : t))
      );
      if (selectedTicket?.id === item.id) {
        setSelectedTicket((prev) =>
          prev ? { ...prev, flag: prevMeta.level, flagMeta: prevMeta } : prev
        );
      }
      alert(`Failed to update priority flag: ${err?.message || 'Server error'}`);
    }
  };

  const toggleCheck = (rawId: string) => {
    setCheckedIds((prev) =>
      prev.includes(rawId) ? prev.filter((id) => id !== rawId) : [...prev, rawId]
    );
  };

  const toggleCheckAllVisible = () => {
    const visibleActionable = paginatedTableItems
      .filter((t) => t.statusGroup !== 'solved')
      .map((t) => t.rawId);
    const allChecked =
      visibleActionable.length > 0 && visibleActionable.every((id) => checkedIds.includes(id));
    if (allChecked) {
      setCheckedIds((prev) => prev.filter((id) => !visibleActionable.includes(id)));
    } else {
      setCheckedIds((prev) => Array.from(new Set([...prev, ...visibleActionable])));
    }
  };

  const renderStatusPill = (group: 'unsolved' | 'pending' | 'solved') => {
    if (group === 'solved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          Solved
        </span>
      );
    }
    if (group === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          In Progress
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
        Pending
      </span>
    );
  };

  const renderKanbanCard = (ticket: BoardItem, group: string, idx: number) => {
    const isSelected = selectedTicket?.id === ticket.id;
    return (
      <div
        key={`${group}-${ticket.id}-${idx}`}
        onClick={() => handleSelectTicket(ticket)}
        className={`border rounded-xl p-3.5 bg-white shadow-2xs hover:shadow-sm cursor-pointer relative transition-all duration-150 h-[142px] flex flex-col justify-between ${
          isSelected
            ? 'border-teal-500 bg-teal-50/20 ring-1 ring-teal-500'
            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50/40'
        }`}
      >
        <div className="flex items-start space-x-3 min-w-0">
          <img
            src={getSafeAvatar(ticket.avatar)}
            alt="Avatar"
            onError={(e) => {
              e.currentTarget.src = STARTER_AVATAR;
            }}
            className="w-9 h-9 rounded-full object-cover shrink-0 border border-gray-100"
          />
          <div className="flex-1 min-w-0 text-xs">
            <div className="flex items-center space-x-1.5 mb-1 h-5">
              <span className="font-bold text-gray-900 truncate max-w-[130px]">{ticket.name}</span>
              <span className="text-gray-400 text-[11px] shrink-0">{ticket.role}</span>
              {ticket.isVip && (
                <span className="bg-amber-400 text-amber-950 text-[9px] font-black px-1.5 rounded-full uppercase shrink-0">
                  VIP
                </span>
              )}
            </div>
            <p className="text-gray-600 line-clamp-2 leading-relaxed text-[11px] h-8 overflow-hidden">
              {ticket.issue}
            </p>
          </div>
        </div>
        <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded border border-gray-200/70 font-medium truncate max-w-[140px]">
            Admin:&nbsp;<b className="text-gray-800 truncate">{ticket.assignedStaffName}</b>
          </span>
          <div className="flex items-center space-x-1.5 text-[10px] text-gray-400 font-medium shrink-0">
            <FlagDotBadge meta={ticket.flagMeta} />
            <span className="font-semibold text-gray-500">{ticket.id}</span>
            <span>{ticket.duration}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-gray-50 font-sans overflow-hidden">
      {/* 1. TOP HEADER BAR */}
      <header className="bg-white border-b border-gray-200 px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-gray-900">
            Report &amp; Support Ticket
          </h1>

          {/* Toggle Report vs Support Ticket */}
          <div className="flex bg-white rounded-lg border border-gray-300 overflow-hidden text-xs font-semibold">
            <button
              type="button"
              onClick={() => setHeaderTab('REPORT')}
              className={`px-4 py-1.5 transition-colors cursor-pointer ${
                headerTab === 'REPORT'
                  ? 'bg-[#00A896] text-white'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              Report
            </button>
            <button
              type="button"
              onClick={() => {
                setHeaderTab('TICKET');
                setActiveCategory('ALL');
              }}
              className={`px-4 py-1.5 transition-colors cursor-pointer ${
                headerTab === 'TICKET'
                  ? 'bg-[#00A896] text-white'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              Support Ticket
            </button>
          </div>
        </div>
      </header>
      <CLevelCategoryManagerModal
        open={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        onChanged={() => {
          refreshCategories();
          refetchBoard();
        }}
      />

      {/* 2. FILTER & SEARCH BAR (High-volume operational bar per design.md) */}
      <div className="bg-white border-b border-gray-200 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ID, reporter, or ${headerTab === 'TICKET' ? 'ticket' : 'report'} description...`}
              className="w-full border border-gray-300 rounded-lg pl-3 pr-8 py-1.5 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-teal-500 bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-2 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filter Staff Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setShowStaffDropdown(!showStaffDropdown)}
              className="flex items-center justify-between border border-gray-300 rounded-lg px-3 py-1.5 bg-white text-xs font-medium w-44 hover:border-gray-400 text-left cursor-pointer"
            >
              <span className="truncate text-gray-800">
                {selectedStaff ? selectedStaff.name : 'All Admin Staff'}
              </span>
              <svg
                className={`w-3.5 h-3.5 ml-1.5 text-gray-400 transition-transform shrink-0 ${
                  showStaffDropdown ? 'rotate-180' : ''
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {showStaffDropdown && (
              <div className="absolute top-full mt-1 left-0 w-60 bg-white border border-gray-200 shadow-xl rounded-xl z-50 py-1 overflow-hidden">
                <div className="px-2 pb-2 pt-1.5 border-b border-gray-100">
                  <input
                    type="text"
                    placeholder="Search staff..."
                    value={staffSearchQuery}
                    onChange={(e) => setStaffSearchQuery(e.target.value)}
                    className="w-full px-2.5 py-1 text-xs border border-gray-300 rounded bg-gray-50 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    autoFocus
                  />
                </div>
                <div className="max-h-56 overflow-y-auto">
                  <div
                    onClick={() => {
                      setSelectedStaff(null);
                      setShowStaffDropdown(false);
                      setStaffSearchQuery('');
                    }}
                    className={`px-3 py-2 text-xs font-bold cursor-pointer border-b border-gray-100 ${
                      !selectedStaff ? 'bg-teal-50 text-teal-700' : 'hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    All Admin Staff
                  </div>
                  {combinedStaffList
                    .filter((s) =>
                      s.name.toLowerCase().includes(staffSearchQuery.toLowerCase())
                    )
                    .map((staff) => (
                      <div
                        key={staff.id}
                        onClick={() => {
                          setSelectedStaff(staff);
                          setShowStaffDropdown(false);
                          setStaffSearchQuery('');
                        }}
                        className={`px-3 py-2 text-xs cursor-pointer flex items-center justify-between ${
                          selectedStaff?.id === staff.id
                            ? 'bg-teal-50 text-teal-700 font-bold'
                            : 'hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <span className="truncate">{staff.name}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>

          {/* Sort selector */}
          <CustomSelect<'priority' | 'default'>
            size="sm"
            className="min-w-[205px]"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: 'priority', label: 'Sort: Highest Priority' },
              { value: 'default', label: 'Sort: Server Default' },
            ]}
          />
        </div>

        {/* Priority Flag Filter Chips */}
        <FlagFilterChips value={flagFilter} onChange={setFlagFilter} />
      </div>

      {/* 3. MAIN CONTENT AREA */}
      <div className="flex flex-1 min-h-0 overflow-hidden p-3 sm:p-4 gap-4">
        {/* LEFT CATEGORY SIDEBAR (VS Code-style Folders & Inline Add for C-Level) */}
        <div className="hidden lg:flex w-56 xl:w-60 flex-col shrink-0 bg-white border border-gray-300 rounded-xl p-3 overflow-y-auto">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="font-bold text-gray-900 text-sm">
              {headerTab === 'REPORT' ? 'Report Categories' : 'Ticket Categories'}
            </h2>
            {isCLevel && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setInlineAddTarget('NEW_FOLDER');
                    setInlineAddName('');
                    setInlineAddFlag('GREEN');
                  }}
                  title="Add New Category Folder (C-Level)"
                  className="p-1 rounded-md text-gray-500 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(true)}
                  title="Full Category Settings (C-Level)"
                  className="p-1 rounded-md text-gray-400 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {isCLevel && inlineAddTarget === 'NEW_FOLDER' && (
            <div className="mb-2.5 p-2 rounded-lg border border-teal-400 bg-teal-50/40 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-800">
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span>New Folder</span>
              </div>
              <input
                type="text"
                autoFocus
                value={inlineAddName}
                disabled={inlineSaving}
                onChange={(e) => setInlineAddName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInlineCreateCategory(headerTab === 'REPORT' ? 'REPORT_FOLDER' : 'TICKET_FOLDER');
                  } else if (e.key === 'Escape') {
                    setInlineAddTarget(null);
                    setInlineAddName('');
                  }
                }}
                placeholder="Folder name + Enter..."
                className="w-full px-2 py-1 text-xs border border-teal-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setInlineAddTarget(null)}
                  className="px-1.5 py-0.5 text-[10px] text-gray-500 hover:text-gray-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={inlineSaving || inlineAddName.trim().length < 2}
                  onClick={() => handleInlineCreateCategory(headerTab === 'REPORT' ? 'REPORT_FOLDER' : 'TICKET_FOLDER')}
                  className="px-2 py-0.5 rounded bg-[#00A896] text-white text-[10px] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Create Folder
                </button>
              </div>
            </div>
          )}

          {headerTab === 'REPORT' ? (
            <div className="space-y-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveCategory('ALL')}
                className={`w-full text-left font-semibold py-2 px-3 rounded-lg flex justify-between items-center transition-colors cursor-pointer ${
                  activeCategory === 'ALL'
                    ? 'bg-[#00A896] text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span>All Reports</span>
                <span className="text-[11px] font-bold">
                  {reportCategoryBaseCount}
                </span>
              </button>

              {sidebarMenus.map((menu, idx) => {
                const isExpanded = expandedMenu === menu.title;
                const folderTargetType = menu.key || getTargetTypeFromMenuTitle(menu.title);
                const isAddingHere = inlineAddTarget === `REPORT:${menu.title}`;
                const pendingReports = tickets.filter((t) => t.type === 'report' && t.statusGroup === 'unsolved');
                const folderPendingCount = (() => {
                  const matched = new Set<string>();
                  const titleLower = menu.title.toLowerCase();
                  pendingReports.forEach((t) => {
                    if (
                      t.category.toLowerCase().includes(titleLower) ||
                      menu.items.some((sub) => {
                        const s = sub.toLowerCase();
                        return (
                          t.category.toLowerCase().includes(s) ||
                          t.subcategory.toLowerCase().includes(s) ||
                          t.issue.toLowerCase().includes(s)
                        );
                      })
                    ) {
                      matched.add(t.id);
                    }
                  });
                  return matched.size;
                })();
                return (
                  <div key={idx}>
                    <div
                      onClick={() => setExpandedMenu(isExpanded ? '' : menu.title)}
                      className={`group w-full flex justify-between items-center py-1.5 px-2 rounded-lg text-left transition-colors cursor-pointer select-none ${
                        isExpanded ? 'text-teal-700 font-bold bg-teal-50/50' : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        {isExpanded ? (
                          <FolderOpen className="w-3.5 h-3.5 shrink-0 text-teal-600" />
                        ) : (
                          <Folder className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                        )}
                        <span className="truncate">{menu.title}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <span
                          title={`${folderPendingCount} pending`}
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                            folderPendingCount > 0
                              ? 'bg-rose-50 text-rose-600 border border-rose-200/80'
                              : 'text-gray-400 font-medium'
                          }`}
                        >
                          {folderPendingCount}
                        </span>
                        {isCLevel && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedMenu(menu.title);
                              setInlineAddTarget(`REPORT:${menu.title}`);
                              setInlineAddName('');
                              setInlineAddFlag('GREEN');
                            }}
                            title={`Add category in ${menu.title}`}
                            className="p-0.5 rounded text-gray-400 hover:text-teal-700 hover:bg-teal-100/70 opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <FilePlus2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <svg
                          className={`w-3.5 h-3.5 transition-transform shrink-0 ${isExpanded ? 'rotate-180' : ''}`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                        </svg>
                      </span>
                    </div>
                    {isExpanded && (
                      <div className="ml-2 mt-1 space-y-0.5 border-l-2 border-teal-200 pl-2">
                        {menu.items.map((item, subIdx) => {
                          const isSubActive = activeCategory.toLowerCase() === item.toLowerCase();
                          const customId = customCategoryMap[`${folderTargetType}:${item.toLowerCase()}`];
                          const subTarget = item.toLowerCase();
                          const subPendingCount = pendingReports.filter((t) => {
                            const sub = (t.subcategory || '').trim().toLowerCase();
                            const cat = (t.category || '').trim().toLowerCase();
                            if (sub) return sub === subTarget || cat === subTarget;
                            return cat === subTarget || (t.issue || '').trim().toLowerCase() === subTarget;
                          }).length;
                          return (
                            <div
                              key={subIdx}
                              className={`group/item flex items-center justify-between gap-1 rounded-md pr-1.5 ${
                                isSubActive ? 'bg-teal-100 text-teal-800 font-bold' : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setActiveCategory(item)}
                                className="flex-1 text-left py-1.5 px-2 text-xs truncate cursor-pointer"
                              >
                                {item}
                              </button>
                              <span
                                title={`${subPendingCount} pending`}
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none shrink-0 ${
                                  subPendingCount > 0
                                    ? isSubActive
                                      ? 'bg-white text-teal-800'
                                      : 'bg-rose-50 text-rose-600 border border-rose-200/80'
                                    : 'text-gray-400 font-medium'
                                }`}
                              >
                                {subPendingCount}
                              </span>
                              {isCLevel && customId && (
                                <button
                                  type="button"
                                  onClick={() => handleInlineDeleteCategory(customId)}
                                  title="Disable category"
                                  className="p-1 text-gray-400 hover:text-red-600 opacity-0 group-hover/item:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}

                        {isCLevel && isAddingHere && (
                          <div className="pt-1 pb-0.5 space-y-1">
                            <input
                              type="text"
                              autoFocus
                              value={inlineAddName}
                              disabled={inlineSaving}
                              onChange={(e) => setInlineAddName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleInlineCreateCategory('REPORT', folderTargetType);
                                } else if (e.key === 'Escape') {
                                  setInlineAddTarget(null);
                                  setInlineAddName('');
                                }
                              }}
                              placeholder="Category name + Enter..."
                              className="w-full px-2 py-1 text-xs border border-teal-400 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                            />
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setInlineAddTarget(null)}
                                className="px-1.5 py-0.5 text-[10px] text-gray-500 hover:text-gray-800 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={inlineSaving || inlineAddName.trim().length < 2}
                                onClick={() => handleInlineCreateCategory('REPORT', folderTargetType)}
                                className="px-2 py-0.5 rounded bg-[#00A896] text-white text-[10px] font-semibold disabled:opacity-50 cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveCategory('ALL')}
                className={`w-full text-left font-semibold py-2 px-3 rounded-lg flex justify-between items-center transition-colors cursor-pointer ${
                  activeCategory === 'ALL'
                    ? 'bg-[#00A896] text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span>All Tickets</span>
                <span className="text-[11px] font-bold">{tickets.filter((t) => t.type === 'ticket').length}</span>
              </button>

              <div>
                {(() => {
                  const pendingTicketsList = tickets.filter(
                    (t) => t.type === 'ticket' && t.statusGroup === 'unsolved'
                  );
                  return (
                    <>
                      <div className="group w-full flex justify-between items-center py-1.5 px-2 rounded-lg text-teal-700 font-bold bg-teal-50/50">
                        <span className="flex items-center gap-1.5 truncate">
                          <FolderOpen className="w-3.5 h-3.5 shrink-0 text-teal-600" />
                          <span>Support Ticket</span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          <span
                            title={`${pendingTicketsList.length} pending`}
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                              pendingTicketsList.length > 0
                                ? 'bg-rose-50 text-rose-600 border border-rose-200/80'
                                : 'text-gray-400 font-medium'
                            }`}
                          >
                            {pendingTicketsList.length}
                          </span>
                          {isCLevel && (
                            <button
                              type="button"
                              onClick={() => {
                                setInlineAddTarget('TICKET');
                                setInlineAddName('');
                                setInlineAddFlag('GREEN');
                              }}
                              title="Add Support Ticket category"
                              className="p-0.5 rounded text-gray-500 hover:text-teal-700 hover:bg-teal-100 cursor-pointer"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </span>
                      </div>

                      <div className="ml-2 mt-1 space-y-0.5 border-l-2 border-teal-200 pl-2">
                        {ticketCategories.map((tc) => {
                          const isSubActive = activeCategory.toLowerCase() === tc.name.toLowerCase();
                          const customId = customCategoryMap[`ticket:${tc.name.toLowerCase()}`];
                          const subTarget = tc.name.toLowerCase();
                          const subPendingCount = pendingTicketsList.filter((t) => {
                            const sub = (t.subcategory || '').trim().toLowerCase();
                            const cat = (t.category || '').trim().toLowerCase();
                            if (sub) return sub === subTarget || cat === subTarget;
                            return cat === subTarget || (t.issue || '').trim().toLowerCase() === subTarget;
                          }).length;
                          return (
                            <div
                              key={tc.id}
                              className={`group/item flex items-center justify-between gap-1 rounded-md pr-1.5 ${
                                isSubActive ? 'bg-teal-100 text-teal-800 font-bold' : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setActiveCategory(tc.name)}
                                className="flex-1 text-left py-1.5 px-2 text-xs truncate cursor-pointer"
                              >
                                {tc.name}
                              </button>
                              <span
                                title={`${subPendingCount} pending`}
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none shrink-0 ${
                                  subPendingCount > 0
                                    ? isSubActive
                                      ? 'bg-white text-teal-800'
                                      : 'bg-rose-50 text-rose-600 border border-rose-200/80'
                                    : 'text-gray-400 font-medium'
                                }`}
                              >
                                {subPendingCount}
                              </span>
                              {isCLevel && customId && (
                                <button
                                  type="button"
                                  onClick={() => handleInlineDeleteCategory(customId)}
                                  title="Disable category"
                                  className="p-1 text-gray-400 hover:text-red-600 opacity-0 group-hover/item:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}

                  {isCLevel && inlineAddTarget === 'TICKET' && (
                    <div className="pt-1 pb-0.5 space-y-1">
                      <input
                        type="text"
                        autoFocus
                        value={inlineAddName}
                        disabled={inlineSaving}
                        onChange={(e) => setInlineAddName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleInlineCreateCategory('SUPPORT_TICKET');
                          } else if (e.key === 'Escape') {
                            setInlineAddTarget(null);
                            setInlineAddName('');
                          }
                        }}
                        placeholder="Ticket category + Enter..."
                        className="w-full px-2 py-1 text-xs border border-teal-400 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                      />
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setInlineAddTarget(null)}
                          className="px-1.5 py-0.5 text-[10px] text-gray-500 hover:text-gray-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={inlineSaving || inlineAddName.trim().length < 2}
                          onClick={() => handleInlineCreateCategory('SUPPORT_TICKET')}
                          className="px-2 py-0.5 rounded bg-[#00A896] text-white text-[10px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </div>

        {/* CENTER WORKSPACE: TABLE QUEUE */}
          <div className="flex-1 min-w-0 flex flex-col gap-3 overflow-hidden">
            {/* Status Tabs + Bulk Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                {[
                  { key: 'all', label: 'All', count: filteredBase.length, badge: 'bg-gray-200 text-gray-800' },
                  { key: 'unsolved', label: 'Pending', count: unsolvedTickets.length, badge: 'bg-red-100 text-red-700' },
                  { key: 'pending', label: 'In Progress', count: pendingTickets.length, badge: 'bg-amber-100 text-amber-700' },
                  { key: 'solved', label: 'Solved', count: solvedTickets.length, badge: 'bg-emerald-100 text-emerald-700' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusTab(tab.key as any)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                      statusTab === tab.key
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        statusTab === tab.key ? 'bg-white/20 text-white' : tab.badge
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Bulk Action Bar */}
              {checkedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 bg-teal-50 border border-teal-200 rounded-lg px-3 py-1.5 text-xs">
                  <span className="font-bold text-teal-900">{checkedIds.length} selected</span>
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => handleBulkAction('pending')}
                    className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Review
                  </button>
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => handleBulkAction('agree')}
                    className="px-2.5 py-1 rounded bg-[#00A896] hover:bg-[#008f80] text-white font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => handleBulkAction('decline')}
                    className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckedIds([])}
                    className="text-gray-500 hover:text-gray-800 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* High-Density Queue Table */}
            <div className="flex-1 min-h-0 flex flex-col bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
              <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
                <table className={ADMIN_TABLE_CLASSES.table}>
                  <thead className={ADMIN_TABLE_CLASSES.thead}>
                    <tr>
                      <th className="px-3 py-3 w-9">
                        <input
                          type="checkbox"
                          onChange={toggleCheckAllVisible}
                          checked={
                            paginatedTableItems.filter((t) => t.statusGroup !== 'solved').length > 0 &&
                            paginatedTableItems
                              .filter((t) => t.statusGroup !== 'solved')
                              .every((t) => checkedIds.includes(t.rawId))
                          }
                          className="rounded border-gray-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                        />
                      </th>
                      <th className="px-3 py-3">Reporter</th>
                      <th className="px-3 py-3">Description &amp; Category</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Admin</th>
                      <th className="px-3 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className={ADMIN_TABLE_CLASSES.tbody}>
                    {loading ? (
                      <KycTableRowSkeleton count={8} />
                    ) : paginatedTableItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                          No {headerTab === 'TICKET' ? 'support tickets' : 'reports'} match the current filter.
                        </td>
                      </tr>
                    ) : (
                      paginatedTableItems.map((item) => {
                        const isSelected = selectedTicket?.id === item.id;
                        return (
                          <tr
                            key={item.rawId || item.id}
                            onClick={() => handleSelectTicket(item)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-teal-50/70' : 'hover:bg-teal-50/35'
                            }`}
                          >
                            <td
                              className="px-3 py-2.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {item.statusGroup !== 'solved' && (
                                <input
                                  type="checkbox"
                                  checked={checkedIds.includes(item.rawId)}
                                  onChange={() => toggleCheck(item.rawId)}
                                  className="rounded border-gray-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                                />
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <img
                                  src={getSafeAvatar(item.avatar)}
                                  alt={item.name}
                                  onError={(e) => {
                                    e.currentTarget.src = STARTER_AVATAR;
                                  }}
                                  className="w-7 h-7 rounded-full object-cover border border-gray-200 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-semibold text-gray-900 truncate max-w-[140px]">
                                    {item.name}
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] text-gray-500">{item.role}</span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                        item.isVip
                                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                          : 'bg-gray-100 text-gray-600 border border-gray-200'
                                      }`}
                                    >
                                      {item.isVip ? 'VIP' : 'Standard'}
                                    </span>
                                    <FlagDotBadge meta={item.flagMeta} />
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 max-w-[280px]">
                              <p className="text-gray-800 font-medium line-clamp-1">{item.issue}</p>
                              <p className="text-[10px] text-gray-500 truncate">
                                {item.category}
                                {item.subcategory ? ` • ${item.subcategory}` : ''}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              {renderStatusPill(item.statusGroup)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-gray-600">
                              {item.assignedStaffName}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectTicket(item);
                                }}
                                className={ADMIN_TABLE_CLASSES.actionBtn}
                              >
                                Detail
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-200/80 shrink-0">
                <AdminPagination
                  page={page}
                  limit={pageSize}
                  total={tableItems.length}
                  totalPages={totalPages}
                  itemCount={paginatedTableItems.length}
                  loading={loading}
                  onPageChange={setPage}
                  onLimitChange={(val) => {
                    setPageSize(val);
                    setPage(1);
                  }}
                />
              </div>
            </div>
          </div>

        {/* 2-COLUMN DETAIL MODAL (Full-focus case review; keeps main table full-width) */}
        {selectedTicket && !merchantModalTarget && (
          <div
            onClick={() => setSelectedTicket(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-3 sm:p-6"
          >
            <div
              key={`detail-${selectedTicket.id}`}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl max-h-[90vh] rounded-2xl border border-gray-200 bg-white flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-gray-200/80 flex items-center justify-between gap-4 shrink-0 bg-white">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <img
                    src={getSafeAvatar(selectedTicket.avatar)}
                    onError={(e) => {
                      e.currentTarget.src = STARTER_AVATAR;
                    }}
                    alt="Profile"
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-gray-100 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[15px] text-gray-900 truncate">{selectedTicket.name}</span>
                      {selectedTicket.role && (
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
                          {String(selectedTicket.role).replace(/^\(|\)$/g, '')}
                        </span>
                      )}
                      {selectedTicket.isVip && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-200">
                          VIP
                        </span>
                      )}
                      {renderStatusPill(selectedTicket.statusGroup)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] text-gray-500">
                      <span className="font-mono text-[10.5px] text-gray-600 bg-gray-100/90 px-2 py-0.5 rounded">
                        {selectedTicket.id}
                      </span>
                      <span className="text-gray-300">&bull;</span>
                      <span>{selectedTicket.duration}</span>
                      {selectedTicket.email && (
                        <>
                          <span className="text-gray-300">&bull;</span>
                          <span className="text-gray-500 truncate">{selectedTicket.email}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors cursor-pointer shrink-0"
                  title="Close Details"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Modal 2-Column Body */}
              <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
                {/* LEFT COLUMN: Report Details & Context */}
                <div className="lg:col-span-7 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-gray-200/80 custom-scrollbar">
                  <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden">
                    <div className="px-4 py-2.5 bg-gray-50/75 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        {selectedTicket.type === 'ticket' ? 'Support Ticket' : 'Report'} Details
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-[11px] font-medium text-gray-700">
                        {selectedTicket.category}
                        {selectedTicket.subcategory ? ` • ${selectedTicket.subcategory}` : ''}
                      </span>
                    </div>

                    <div className="p-4 space-y-3.5">
                      <div>
                        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
                          Report Reason
                        </span>
                        <p className="text-[13px] text-gray-800 leading-relaxed whitespace-pre-wrap bg-gray-50/75 border border-gray-100 rounded-lg px-3.5 py-2.5">
                          {selectedTicket.issue || '-'}
                        </p>
                      </div>

                      {selectedTicket.evidence.length > 0 && (
                        <div className="pt-3 border-t border-gray-100">
                          <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide block mb-2">
                            Reporter Evidence ({selectedTicket.evidence.length})
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {selectedTicket.evidence.map((url, i) => {
                              const isBroken = Boolean(failedThumbnails[url]);
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => {
                                    setPreviewLoadError(false);
                                    setPreviewAttachmentUrl(url);
                                  }}
                                  className="group relative block w-full text-left border border-gray-200/90 rounded-lg overflow-hidden bg-gray-50 hover:border-teal-400 hover:shadow-xs transition-all cursor-pointer"
                                  title="Click to enlarge attachment"
                                >
                                  {isBroken ? (
                                    <div className="flex flex-col items-center justify-center h-24 px-2 text-center bg-gray-50 text-gray-400">
                                      <span className="text-[11px] font-semibold text-gray-600">Evidence {i + 1}</span>
                                      <span className="text-[10px] text-gray-400 mt-0.5">Click to view details</span>
                                    </div>
                                  ) : (
                                    <img
                                      src={url}
                                      alt={`Evidence ${i + 1}`}
                                      onError={() =>
                                        setFailedThumbnails((prev) => ({ ...prev, [url]: true }))
                                      }
                                      className="w-full h-24 object-cover group-hover:scale-[1.03] transition-transform duration-200"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {selectedTicket.type !== 'ticket' && (
                    <ReportTargetContextCard
                      reportId={String(selectedTicket.rawId || selectedTicket.id).replace(/^#/, '')}
                      userDetailBaseHref="/admin/supervisor/users"
                      onContextLoaded={setActiveReportContext}
                      onOpenMerchantModal={(target) => setMerchantModalTarget(target)}
                      onPreviewImage={(url) => {
                        setPreviewLoadError(false);
                        setPreviewAttachmentUrl(url);
                      }}
                    />
                  )}
                </div>

                {/* RIGHT COLUMN: Assignment, Moderation History & Action Form */}
                <div className="lg:col-span-5 flex flex-col min-h-0 bg-white">
                  <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
                        Case Assignment
                      </span>
                      <CaseAssignmentBar
                        caseType={selectedTicket.type === 'ticket' ? 'SUPPORT_TICKET' : 'REPORT'}
                        caseId={String(selectedTicket.rawId || selectedTicket.id).replace(/^#/, '')}
                        assignment={(selectedTicket as any).assignment}
                        pendingTransfer={(selectedTicket as any).pending_transfer}
                        isTakenOverReadOnly={(selectedTicket as any).is_taken_over_readonly}
                        takenOverBadge={(selectedTicket as any).taken_over_badge}
                        canClaim={(selectedTicket as any).can_claim}
                        canTransfer={(selectedTicket as any).can_transfer}
                        canTakeOver={(selectedTicket as any).can_take_over}
                        isSolved={selectedTicket.statusGroup === 'solved'}
                        onUpdated={refetchBoard}
                      />
                    </div>

                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
                        Handling Notes
                      </span>
                      {selectedTicket.adminNote ? (
                        <div className="bg-teal-50/50 border border-teal-200/75 rounded-xl p-4 space-y-3">
                          {selectedTicket.adminNote
                            .split(/\n+/)
                            .filter((line) => line.trim() !== '' && line.trim() !== '---')
                            .map((line, idx, arr) => {
                              const actionMatch = line.match(/^\[(?:Tindakan|Action):\s*([^\]]+)\]\s*(.*)$/i);
                              const rawAction = actionMatch ? actionMatch[1].trim().toLowerCase() : null;
                              const noteBody = actionMatch ? actionMatch[2].trim() : line;

                              const actionBadgeMap: Record<string, { label: string; cls: string }> = {
                                warning: { label: 'Action: Warning Issued', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
                                remove_content: { label: 'Action: Content Removed', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
                                suspend_account: { label: 'Action: Account Suspended', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
                                suspend_business: { label: 'Action: Store Suspended', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
                                resolved: { label: 'Action: Resolved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                                declined: { label: 'Action: Declined', cls: 'bg-gray-100 text-gray-700 border-gray-200' },
                              };
                              const badge = rawAction
                                ? actionBadgeMap[rawAction] || {
                                    label: `Action: ${rawAction.replace(/_/g, ' ')}`,
                                    cls: 'bg-teal-100/80 text-teal-800 border-teal-200',
                                  }
                                : null;

                              return (
                                <div
                                  key={idx}
                                  className={`space-y-1.5 ${
                                    idx < arr.length - 1 ? 'pb-3 border-b border-teal-200/60' : ''
                                  }`}
                                >
                                  {badge && (
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${badge.cls}`}
                                    >
                                      {badge.label}
                                    </span>
                                  )}
                                  {noteBody && (
                                    <p className="text-[13px] text-gray-800 whitespace-pre-wrap leading-relaxed">
                                      {noteBody}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      ) : (
                        <div className="bg-gray-50/80 border border-dashed border-gray-200 rounded-xl p-4 text-xs text-gray-400 text-center">
                          No handling notes for this report yet.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Moderation Action Form */}
                  {selectedTicket.statusGroup !== 'solved' && (selectedTicket as any).can_reply !== false ? (() => {
                    const isCaseClaimed = Boolean(
                      (selectedTicket as any)?.assignment?.owner_user_id ||
                      (selectedTicket as any)?.assignment?.owner_name
                    );
                    return (
                    <div className="p-5 bg-gray-50/60 shrink-0 border-t border-gray-200/80 space-y-3">
                      {!isCaseClaimed && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                          Click &ldquo;Handle Now&rdquo; above before processing, declining, or changing the priority of this report.
                        </div>
                      )}
                      {selectedTicket.statusGroup === 'pending' && selectedTicket.type !== 'ticket' && (
                        <div>
                          <CustomSelect
                            label="Action"
                            size="sm"
                            value={actionTaken}
                            onChange={setActionTaken}
                            options={[
                              { value: 'resolved', label: 'Resolve Report', dotClass: 'bg-emerald-500' },
                              { value: 'warning', label: 'Issue Warning', dotClass: 'bg-amber-400' },
                              { value: 'remove_content', label: 'Remove Content / Product', dotClass: 'bg-orange-500' },
                              { value: 'suspend_account', label: 'Suspend Account (+1 Suspend Point)', dotClass: 'bg-rose-500' },
                              { value: 'suspend_business', label: 'Suspend Business / Store (+1 Owner Point)', dotClass: 'bg-rose-600' },
                            ]}
                          />
                          {activeReportContext && activeReportContext.relatedPendingCount > 0 && (
                            <label className="mt-2 flex items-center gap-2 text-[11px] text-gray-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={resolveRelatedReports}
                                onChange={(e) => setResolveRelatedReports(e.target.checked)}
                                className="rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                              />
                              <span>
                                Also resolve <strong>{activeReportContext.relatedPendingCount}</strong> other reports for the same target
                              </span>
                            </label>
                          )}
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                          Message for Reporter <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                          required
                          disabled={!isCaseClaimed || submittingAction}
                          value={notesInput}
                          onChange={(e) => {
                            setNotesInput(e.target.value);
                            if (notesError && e.target.value.trim()) setNotesError(null);
                          }}
                          placeholder={isCaseClaimed ? "Write a response or investigation result for the reporter..." : "Click \"Handle Now\" first to write a message..."}
                          className={`w-full border rounded-xl px-3 py-2 bg-white resize-none text-xs focus:outline-none focus:ring-2 text-gray-800 h-20 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed ${
                            notesError
                              ? 'border-rose-400 focus:ring-rose-500/20 focus:border-rose-500'
                              : 'border-gray-200 focus:ring-teal-500/20 focus:border-teal-500'
                          }`}
                        />
                        {notesError && (
                          <p className="mt-1 text-[11px] font-medium text-rose-600">{notesError}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {selectedTicket.statusGroup === 'unsolved' && (
                          <>
                            <button
                              type="button"
                              disabled={!isCaseClaimed || submittingAction}
                              onClick={() => handleAction('InProgress')}
                              className="h-9 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold px-3.5 rounded-lg flex-1 flex items-center justify-center whitespace-nowrap transition-colors shadow-2xs cursor-pointer"
                            >
                              {submittingAction ? 'Processing...' : 'Process Report'}
                            </button>
                            <button
                              type="button"
                              disabled={!isCaseClaimed || submittingAction}
                              onClick={() => handleAction('Decline')}
                              className="h-9 bg-white hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed text-rose-600 border border-rose-200 text-xs font-semibold px-3.5 rounded-lg flex-1 flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer"
                            >
                              Decline Report
                            </button>
                          </>
                        )}
                        {selectedTicket.statusGroup === 'pending' && (
                          <button
                            type="button"
                            disabled={!isCaseClaimed || submittingAction}
                            onClick={() => handleAction('Solve')}
                            className="h-9 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold px-3.5 rounded-lg flex-1 flex items-center justify-center whitespace-nowrap transition-colors shadow-2xs cursor-pointer"
                          >
                            {submittingAction ? 'Processing...' : 'Resolve'}
                          </button>
                        )}

                        <FlagSelectorPopover
                          currentMeta={selectedTicket.flagMeta}
                          disabled={!isCaseClaimed || submittingAction}
                          onSelect={(flag) => handleSetPriority(flag)}
                          direction="up"
                          align="right"
                        />
                      </div>
                    </div>
                    );
                  })() : selectedTicket.statusGroup === 'solved' ? (
                    <div className="px-5 py-3.5 bg-emerald-50/70 border-t border-emerald-200/70 text-xs font-medium text-emerald-800 flex items-center gap-2 shrink-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <span>This case has been resolved.</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* In-App Attachment Preview Pop-up Modal */}
        {previewAttachmentUrl && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4"
            onClick={() => setPreviewAttachmentUrl(null)}
          >
            <div
              className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
                <h3 className="text-sm font-bold text-gray-900">Evidence Attachment Preview</h3>
                <button
                  type="button"
                  onClick={() => setPreviewAttachmentUrl(null)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-200 transition-colors"
                >
                  Close
                </button>
              </div>
              <div className="p-4 flex flex-col items-center justify-center bg-gray-900/5 min-h-[260px] max-h-[75vh] overflow-auto">
                {previewLoadError ? (
                  <div className="text-center py-10 px-4 max-w-md">
                    <p className="text-sm font-semibold text-gray-800 mb-1">
                      Unable to load image
                    </p>
                    <p className="text-xs text-gray-500 mb-3">
                      The media server is unreachable or the file is not yet available in storage.
                    </p>
                    <p className="text-[11px] font-mono text-gray-500 bg-white border border-gray-200 rounded-lg px-3 py-2 break-all">
                      {previewAttachmentUrl}
                    </p>
                  </div>
                ) : /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(previewAttachmentUrl) || /\/videos?\//i.test(previewAttachmentUrl) ? (
                  <video
                    src={previewAttachmentUrl}
                    controls
                    autoPlay
                    playsInline
                    className="max-h-[68vh] w-full max-w-2xl rounded-lg bg-black shadow-sm"
                  />
                ) : (
                  <img
                    src={previewAttachmentUrl}
                    alt="Evidence Attachment Preview"
                    onError={() => setPreviewLoadError(true)}
                    className="max-h-[68vh] w-auto rounded-lg object-contain shadow-sm"
                  />
                )}
              </div>
            </div>
          </div>
        )}
        {/* Confirm Solve / Decline Modal */}
        <ConfirmSolveModal
          open={Boolean(pendingSolveAction)}
          title={
            pendingSolveAction === 'Decline'
              ? 'Confirm Decline & Resolve Report'
              : 'Confirm Resolve Report (Solved)'
          }
          itemLabel={selectedTicket ? `${selectedTicket.id} • ${selectedTicket.category}` : undefined}
          loading={submittingAction}
          onCancel={() => setPendingSolveAction(null)}
          onConfirm={() => {
            if (pendingSolveAction) executeAction(pendingSolveAction);
          }}
        />

        <MerchantDetailModal
          businessId={merchantModalTarget?.businessId || null}
          initialTab={merchantModalTarget?.tab}
          postId={merchantModalTarget?.postId}
          productId={merchantModalTarget?.productId}
          reviewId={merchantModalTarget?.reviewId}
          commentId={merchantModalTarget?.commentId}
          readOnly={false}
          onClose={() => setMerchantModalTarget(null)}
        />
      </div>
    </div>
  );
}

export default function SupervisorReportPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'C_LEVEL', 'CMO']}>
      <Suspense fallback={<div className="p-6 text-sm text-gray-400">Loading...</div>}>
        <SupervisorReportContent />
      </Suspense>
    </RoleGuard>
  );
}
