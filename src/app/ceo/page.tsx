"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { BASE_URL } from "@/constants/api/admin/login";
import { checkSession, logoutUser } from "@/services/authService";
import { getDashboardPathByRole } from "@/utils/roleRedirect";
import { isZulhanAccount } from "@/hooks/usePermission";
import { OperationalTopBar } from "@/components/layout/OperationalTopBar";
import { MetricCardSkeleton, CmoDivisionSkeleton } from "@/components/ui/Skeleton";
import { CeoPlayStorePanel } from "@/components/ceo/CeoPlayStorePanel";
import {
  Users,
  Award,
  Briefcase,
  Cpu,
  Search,
  ChevronDown,
  ChevronRight,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  ExternalLink,
  X,
  LayoutGrid,
  Smartphone,
} from "lucide-react";

interface OrgScoreComponent {
  label: string;
  weight: number;
  rawValue: string;
  normalizedScore: number;
}

interface OrgMember {
  id: string;
  workerId: string;
  name: string;
  email: string | null;
  role: string;
  jobTitle: string;
  phone: string | null;
  address: string | null;
  avatarUrl: string | null;
  teamPhotoUrl: string | null;
  division: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  showOnTeamPage: boolean;
  referralCode: string | null;
  referredMerchantsCount: number;
  ktpVerified: boolean;
  lastLoginAt: string | null;
  score: number | null;
  maxScore: number;
  components: OrgScoreComponent[];
}

interface OperationalDivision {
  id: string;
  name: string;
  divisionScore: number;
  maxScore: number;
  supervisor: OrgMember | null;
  members: OrgMember[];
}

interface DirectDivision {
  id: string;
  name: string;
  members: OrgMember[];
}

interface CeoOrgResponse {
  period: string;
  summary: {
    totalActiveEmployees: number;
    cooOperationalAvgScore: number;
    operationalCount: number;
    productTechBusinessCount: number;
  };
  cooHead: OrgMember | null;
  operationalDivisions: OperationalDivision[];
  directDivisions: DirectDivision[];
}

const STARTER_AVATAR = "/assets/avatars/starter-photo-profile.jpg";

function safeAvatar(url?: string | null) {
  if (!url || url.includes("unsplash.com") || url.includes("pravatar.cc")) {
    return STARTER_AVATAR;
  }
  return url;
}

type DivisionFilter =
  | "ALL"
  | "OPERATIONAL"
  | "op-support"
  | "op-sales"
  | "op-smm"
  | "dir-business"
  | "dir-it"
  | "dir-design"
  | "dir-qa";

export default function CeoPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [orgData, setOrgData] = useState<CeoOrgResponse | null>(null);
  const [ceoTab, setCeoTab] = useState<"directory" | "playstore">("directory");
  const [searchQuery, setSearchQuery] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<DivisionFilter>("ALL");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    "op-support": true,
    "op-sales": true,
    "op-smm": true,
    "dir-business": true,
    "dir-it": true,
    "dir-design": true,
    "dir-qa": true,
  });
  const [selectedMember, setSelectedMember] = useState<OrgMember | null>(null);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const sessionUser = await checkSession();
        if (!sessionUser) {
          router.replace("/login");
          return;
        }
        const roleUpper = String(sessionUser.role || "").toUpperCase();
        const jobTitleLower = String((sessionUser as any).jobTitle || "").toLowerCase();
        const emailLower = String(sessionUser.email || "").toLowerCase();
        const isCeo =
          isZulhanAccount(sessionUser) ||
          roleUpper === "CEO" ||
          (roleUpper === "C_LEVEL" &&
            (jobTitleLower.includes("ceo") ||
              jobTitleLower.includes("chief executive") ||
              emailLower === "ig.ricky.jo@gmail.com"));
        if (!isCeo) {
          router.replace(getDashboardPathByRole(sessionUser.role));
          return;
        }

        if (!active) return;
        setCurrentUser(sessionUser);
        setAuthorized(true);

        const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
        const res = await fetch(`${BASE_URL}/cmo/ceo-org`, {
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && json.success && json.data) {
          setOrgData(json.data);
        }
      } catch {
        router.replace("/login");
      } finally {
        if (active) setLoading(false);
      }
    };

    init();
    return () => {
      active = false;
    };
  }, [router]);

  const filterMember = (m: OrgMember) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.workerId.toLowerCase().includes(q) ||
      (m.jobTitle || "").toLowerCase().includes(q) ||
      (m.email || "").toLowerCase().includes(q)
    );
  };

  const filteredOperational = useMemo(() => {
    if (!orgData) return [];
    if (divisionFilter.startsWith("dir-")) return [];
    return orgData.operationalDivisions
      .filter((d) => divisionFilter === "ALL" || divisionFilter === "OPERATIONAL" || divisionFilter === d.id)
      .map((d) => ({
        ...d,
        members: d.members.filter(filterMember),
      }));
  }, [orgData, divisionFilter, searchQuery]);

  const filteredDirect = useMemo(() => {
    if (!orgData) return [];
    if (divisionFilter === "OPERATIONAL" || divisionFilter.startsWith("op-")) return [];
    return orgData.directDivisions
      .filter((d) => divisionFilter === "ALL" || divisionFilter === d.id)
      .map((d) => ({
        ...d,
        members: d.members.filter(filterMember),
      }));
  }, [orgData, divisionFilter, searchQuery]);

  if (!authorized && loading) {
    return (
      <div className="flex h-[100dvh] w-full bg-[#F9FAFB] p-6 space-y-6">
        <div className="max-w-7xl mx-auto w-full space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <MetricCardSkeleton key={i} />
            ))}
          </div>
          <CmoDivisionSkeleton count={3} />
        </div>
      </div>
    );
  }

  if (!authorized) return null;

  const filterTabs: { id: DivisionFilter; label: string }[] = [
    { id: "ALL", label: "All Employees" },
    { id: "OPERATIONAL", label: "Operations (COO)" },
    { id: "op-support", label: "Customer Support" },
    { id: "op-sales", label: "Sales & Partnership" },
    { id: "op-smm", label: "Social Media" },
    { id: "dir-business", label: "Business Team" },
    { id: "dir-it", label: "IT Team" },
    { id: "dir-design", label: "Design Team" },
    { id: "dir-qa", label: "QA Team" },
  ];

  return (
    <div className="flex h-[100dvh] w-full bg-[#F9FAFB] font-sans text-gray-800 overflow-hidden">
      {/* Left Sidebar */}
      <aside className="fixed inset-x-0 bottom-0 z-40 flex h-16 w-full shrink-0 select-none items-center border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:z-20 md:h-screen md:w-16 md:flex-col md:gap-6 md:border-r md:border-t-0 md:py-4">
        <div className="w-10 h-10 hidden md:flex items-center justify-center">
          <Image
            src="/assets/logo/toentoen-logo.png"
            alt="ToenToen Logo"
            width={40}
            height={40}
            className="w-10 h-10 rounded-xl object-contain shadow-xs"
          />
        </div>
        <nav className="flex w-full flex-row items-center justify-around md:w-auto md:flex-col md:justify-start md:gap-4">
          <Link
            href="/ceo"
            aria-label="CEO Organization Directory"
            className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70 transition-colors"
          >
            <LayoutGrid className="h-5 w-5" />
            <span className="text-[10px] font-medium leading-none md:hidden">CEO</span>
            <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
              CEO Organization Directory
            </span>
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 h-[100dvh] overflow-y-auto overflow-x-hidden min-w-0">
        <main className="w-full bg-[#F8FAFB] min-h-screen pb-24 md:pb-10">
          <OperationalTopBar
            activeTab="ceo"
            name={currentUser?.name || "CEO"}
            role={currentUser?.jobTitle || currentUser?.roleLabel || "Chief Executive Officer"}
            avatarUrl={currentUser?.avatarUrl}
            onLogout={() => logoutUser()}
          />

          <div className="px-3 sm:px-6 pt-1 space-y-5 max-w-7xl mx-auto">
            {/* Page Title & Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#007A74]">
                  {ceoTab === "playstore" ? "Mobile App Intelligence" : "Executive Directory"}
                </p>
                <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">
                  {ceoTab === "playstore"
                    ? "App & Google Play Store Analytics"
                    : "Organization Structure & Team Performance"}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex rounded-xl bg-white border border-gray-200 p-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setCeoTab("directory")}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      ceoTab === "directory"
                        ? "bg-[#00A896] text-white shadow-2xs"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Organization Directory</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCeoTab("playstore")}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      ceoTab === "playstore"
                        ? "bg-[#00A896] text-white shadow-2xs"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>App &amp; Play Store</span>
                  </button>
                </div>

                {ceoTab === "directory" && (
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name, Worker ID, title..."
                      className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                    />
                  </div>
                )}
              </div>
            </div>

            {ceoTab === "playstore" ? (
              <CeoPlayStorePanel />
            ) : (
              <>

            {/* 4-Column Executive Summary Strip */}
            {loading || !orgData ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <MetricCardSkeleton key={i} />
                ))}
              </div>
            ) : (
              <div className="bg-white border border-gray-200/90 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-gray-100 shadow-2xs">
                <div className="p-4 sm:px-5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    Active Employees
                  </span>
                  <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
                    {orgData.summary.totalActiveEmployees}
                  </p>
                </div>

                <div className="p-4 sm:px-5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    COO Operational Score
                  </span>
                  <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
                    {orgData.summary.cooOperationalAvgScore}
                    <span className="text-xs font-medium text-gray-400 ml-1">/ 100</span>
                  </p>
                </div>

                <div className="p-4 sm:px-5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    Operational Divisions
                  </span>
                  <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
                    {orgData.summary.operationalCount}
                  </p>
                </div>

                <div className="p-4 sm:px-5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    Product, Tech &amp; Business
                  </span>
                  <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
                    {orgData.summary.productTechBusinessCount}
                  </p>
                </div>
              </div>
            )}

            {/* Division Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {filterTabs.map((tab) => {
                const active = divisionFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDivisionFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-gray-900 text-white"
                        : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 hover:text-gray-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {loading || !orgData ? (
              <CmoDivisionSkeleton count={3} />
            ) : (
              <div className="space-y-5">
                {/* BLOK A: OPERASIONAL DI BAWAH COO */}
                {filteredOperational.length > 0 && (
                  <section className="bg-white border border-gray-200/90 rounded-xl overflow-hidden shadow-2xs">
                    <div className="px-5 py-3.5 bg-gray-50/70 border-b border-gray-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-bold text-gray-900">
                          Operational Divisions (COO)
                        </h2>
                        <p className="text-[11px] text-gray-500">
                          Customer Support, Sales &amp; Partnership, and Social Media
                        </p>
                      </div>

                      {orgData.cooHead && (
                        <button
                          type="button"
                          onClick={() => setSelectedMember(orgData.cooHead)}
                          className="flex items-center gap-2.5 bg-white hover:border-teal-400 border border-gray-200 rounded-lg px-3 py-1.5 transition-colors text-left cursor-pointer"
                        >
                          <img
                            src={safeAvatar(orgData.cooHead.avatarUrl)}
                            alt={orgData.cooHead.name}
                            className="w-7 h-7 rounded-full object-cover border border-gray-200"
                          />
                          <div>
                            <p className="text-xs font-semibold text-gray-900 leading-tight">{orgData.cooHead.name}</p>
                            <p className="text-[11px] text-gray-500 leading-tight">
                              COO &bull;{" "}
                              <span className="font-semibold text-[#007A74] tabular-nums">
                                {orgData.cooHead.score}/100
                              </span>
                            </p>
                          </div>
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-gray-200/80">
                      {filteredOperational.map((div) => {
                        const isExp = !!expanded[div.id];
                        const spv = div.supervisor;

                        return (
                          <div key={div.id} className="bg-white">
                            {/* Division Header Row */}
                            <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-gray-50/60 transition-colors">
                              <div className="flex items-center gap-3 min-w-0">
                                {div.members.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setExpanded((p) => ({ ...p, [div.id]: !p[div.id] }))}
                                    className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                                  >
                                    {isExp ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                  </button>
                                ) : (
                                  <span className="w-6 shrink-0" aria-hidden="true" />
                                )}
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h3 className="text-xs sm:text-sm font-bold text-gray-900">{div.name}</h3>
                                    <span className="text-[11px] text-gray-400 tabular-nums">
                                      ({div.members.length} members)
                                    </span>
                                  </div>
                                  {spv && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedMember(spv)}
                                      className="text-[11px] text-gray-500 hover:text-teal-700 cursor-pointer mt-0.5"
                                    >
                                      Supervisor: <span className="font-semibold text-gray-700">{spv.name}</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <span className="text-xs font-bold text-[#007A74] bg-teal-50 border border-teal-200/70 px-2.5 py-1 rounded-md tabular-nums">
                                Score {div.divisionScore}/100
                              </span>
                            </div>

                            {/* Expanded Staff Table Rows */}
                            {isExp && div.members.length > 0 && (
                              <div className="border-t border-gray-100 divide-y divide-gray-100 bg-gray-50/30">
                                {div.members.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => setSelectedMember(m)}
                                    className="w-full text-left px-5 pl-12 py-3 hover:bg-teal-50/30 transition-colors cursor-pointer"
                                  >
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                                      <div className="lg:col-span-3 flex items-center gap-3 min-w-0">
                                        <img
                                          src={safeAvatar(m.avatarUrl)}
                                          alt={m.name}
                                          className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                                        />
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-gray-900 truncate">
                                            {m.name}
                                          </p>
                                          <p className="text-[11px] text-gray-500 truncate">
                                            {m.jobTitle} &bull;{" "}
                                            <span className="font-semibold text-[#007A74] tabular-nums">
                                              {m.score ?? 0}/100
                                            </span>
                                          </p>
                                        </div>
                                      </div>

                                      <div
                                        className={`lg:col-span-9 grid grid-cols-2 gap-3 ${
                                          m.components.length >= 5
                                            ? 'sm:grid-cols-5'
                                            : m.components.length === 3
                                              ? 'sm:grid-cols-3'
                                              : 'sm:grid-cols-4'
                                        }`}
                                      >
                                        {m.components.map((c) => (
                                          <div key={c.label} className="flex flex-col justify-between min-w-0">
                                            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider leading-tight break-words">
                                              {c.label} ({c.weight}%)
                                            </span>
                                            <span className="text-xs font-semibold text-gray-800 tabular-nums mt-0.5">
                                              {c.rawValue}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* BLOK B: PRODUCT, TECH & BUSINESS DI BAWAH CEO */}
                {filteredDirect.length > 0 && (
                  <section className="bg-white border border-gray-200/90 rounded-xl overflow-hidden shadow-2xs">
                    <div className="px-5 py-3.5 bg-gray-50/70 border-b border-gray-200/80">
                      <h2 className="text-sm font-bold text-gray-900">
                        Product, Tech &amp; Business Teams (Direct CEO)
                      </h2>
                      <p className="text-[11px] text-gray-500">
                        Business, IT, Design &amp; Quality Assurance
                      </p>
                    </div>

                    <div className="divide-y divide-gray-200/80">
                      {filteredDirect.map((div) => {
                        const isExp = !!expanded[div.id];
                        return (
                          <div key={div.id} className="p-4 sm:px-5">
                            <button
                              type="button"
                              onClick={() => setExpanded((p) => ({ ...p, [div.id]: !p[div.id] }))}
                              className="flex items-center gap-2 text-xs sm:text-sm font-bold text-gray-800 hover:text-gray-900 cursor-pointer mb-3"
                            >
                              {isExp ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                              <span>{div.name}</span>
                              <span className="text-[11px] font-medium text-gray-400 tabular-nums">
                                ({div.members.length})
                              </span>
                            </button>

                            {isExp && (
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pl-6">
                                {div.members.length === 0 ? (
                                  <p className="text-xs text-gray-400 py-1">
                                    No members match your search.
                                  </p>
                                ) : (
                                  div.members.map((m) => (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => setSelectedMember(m)}
                                      className="flex items-center justify-between gap-2.5 p-3 rounded-lg border border-gray-200 bg-white hover:border-teal-400 hover:bg-teal-50/20 transition-colors text-left cursor-pointer"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <img
                                          src={safeAvatar(m.avatarUrl)}
                                          alt={m.name}
                                          className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                                        />
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-gray-900 truncate">
                                            {m.name}
                                          </p>
                                          <p className="text-[11px] text-gray-500 truncate">
                                            {m.jobTitle}
                                          </p>
                                        </div>
                                      </div>
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Modal Detail Pegawai */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedMember(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <img
                  src={safeAvatar(selectedMember.avatarUrl)}
                  alt={selectedMember.name}
                  className="w-11 h-11 rounded-full object-cover border border-gray-200"
                />
                <div>
                  <h3 className="text-sm font-bold text-gray-900">{selectedMember.name}</h3>
                  <p className="text-xs text-teal-700 font-semibold">
                    {selectedMember.jobTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700">
                  <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate">{selectedMember.email || "-"}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>{selectedMember.phone || "-"}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate">{selectedMember.address || "-"}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>
                    Last login:{" "}
                    {selectedMember.lastLoginAt
                      ? new Date(selectedMember.lastLoginAt).toLocaleDateString("en-US")
                      : "Never"}
                  </span>
                </div>
              </div>

              {selectedMember.score !== null && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-800">This Month&apos;s Performance Score</span>
                    <span className="text-sm font-extrabold text-[#00A896]">
                      {selectedMember.score} / {selectedMember.maxScore}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedMember.components.map((c) => (
                      <div key={c.label} className="p-2.5 rounded-lg border border-gray-200 bg-white">
                        <span className="text-[10px] font-bold text-gray-400 uppercase block">
                          {c.label} ({c.weight}%)
                        </span>
                        <span className="text-xs font-bold text-gray-900">{c.rawValue}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedMember.bio && (
                <div className="p-3.5 rounded-xl bg-teal-50/50 border border-teal-100">
                  <span className="text-[10px] font-bold uppercase text-teal-700 block mb-1">
                    Web Bio
                  </span>
                  <p className="text-gray-700 italic leading-relaxed">{selectedMember.bio}</p>
                </div>
              )}

              {selectedMember.linkedinUrl && (
                <a
                  href={selectedMember.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A66C2] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open LinkedIn Profile</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
