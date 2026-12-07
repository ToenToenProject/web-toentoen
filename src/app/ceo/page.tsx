"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { BASE_URL } from "@/constants/api/admin/login";
import { checkSession, logoutUser } from "@/services/authService";
import { getDashboardPathByRole } from "@/utils/roleRedirect";
import { OperationalTopBar } from "@/components/layout/OperationalTopBar";
import { MetricCardSkeleton, CmoDivisionSkeleton } from "@/components/ui/Skeleton";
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
  UserCircle,
  LayoutGrid,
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
        if (roleUpper !== "CEO" && roleUpper !== "C_LEVEL") {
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
    { id: "ALL", label: "Semua Pegawai" },
    { id: "OPERATIONAL", label: "Operasional (COO)" },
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
      <aside className="fixed inset-x-0 bottom-0 z-40 flex h-16 w-full shrink-0 select-none items-center border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:z-20 md:h-screen md:w-16 md:flex-col md:gap-6 md:overflow-hidden md:border-r md:border-t-0 md:py-4">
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
            className="flex flex-col items-center gap-0.5 rounded-lg p-2 bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70"
            title="CEO Organization Directory"
          >
            <LayoutGrid className="h-5 w-5" />
            <span className="text-[9px] font-bold">CEO</span>
          </Link>
          <Link
            href="/profile"
            className="flex flex-col items-center gap-0.5 rounded-lg p-2 text-gray-400 hover:bg-teal-50/40 hover:text-[#007A74] transition-colors"
            title="Profil Saya"
          >
            <UserCircle className="h-5 w-5" />
            <span className="text-[9px] font-semibold">Profile</span>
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
            {/* Page Title & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  Struktur Organisasi & Daftar Pegawai (CEO)
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Pantau seluruh divisi di bawah COO maupun tim langsung di bawah CEO.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, Worker ID, jabatan..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-2xs"
                />
              </div>
            </div>

            {/* 4 KPI Cards */}
            {loading || !orgData ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <MetricCardSkeleton key={i} />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Total Pegawai Aktif
                    </span>
                    <Users className="w-4 h-4 text-[#00A896]" />
                  </div>
                  <p className="text-2xl font-extrabold text-gray-900">
                    {orgData.summary.totalActiveEmployees}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Personel internal terdaftar</p>
                </div>

                <div className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Skor Operasional COO
                    </span>
                    <Award className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-gray-900">
                    {orgData.summary.cooOperationalAvgScore}
                    <span className="text-sm font-semibold text-gray-400"> / 100</span>
                  </p>
                  <p className="text-xs text-emerald-600 mt-1">Rata-rata Support, Sales & SMM</p>
                </div>

                <div className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Tim Operasional (COO)
                    </span>
                    <Briefcase className="w-4 h-4 text-teal-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-gray-900">
                    {orgData.summary.operationalCount}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">COO, CS, Sales & Social Media</p>
                </div>

                <div className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Product, Tech & Business
                    </span>
                    <Cpu className="w-4 h-4 text-cyan-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-gray-900">
                    {orgData.summary.productTechBusinessCount}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Business, IT, Design & QA Team</p>
                </div>
              </div>
            )}

            {/* Division Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {filterTabs.map((tab) => {
                const active = divisionFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDivisionFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-[#00A896] text-white shadow-xs"
                        : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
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
              <div className="space-y-6">
                {/* BLOK A: OPERASIONAL DI BAWAH COO */}
                {filteredOperational.length > 0 && (
                  <section className="bg-white border border-gray-200/90 rounded-xl p-5 sm:p-6 shadow-2xs space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#00A896] bg-teal-50 px-2.5 py-1 rounded-full">
                          Jalur Operasional
                        </span>
                        <h2 className="text-base font-bold text-gray-900 mt-1.5">
                          Divisi di Bawah COO
                        </h2>
                      </div>

                      {orgData.cooHead && (
                        <button
                          type="button"
                          onClick={() => setSelectedMember(orgData.cooHead)}
                          className="flex items-center gap-3 bg-gray-50 hover:bg-teal-50/50 border border-gray-200 rounded-xl px-3.5 py-2 transition-colors text-left cursor-pointer"
                        >
                          <img
                            src={safeAvatar(orgData.cooHead.avatarUrl || orgData.cooHead.teamPhotoUrl)}
                            alt={orgData.cooHead.name}
                            className="w-9 h-9 rounded-full object-cover border border-gray-200"
                          />
                          <div>
                            <p className="text-xs font-bold text-gray-900">{orgData.cooHead.name}</p>
                            <p className="text-[11px] text-gray-500">
                              {orgData.cooHead.jobTitle} • Skor{" "}
                              <span className="font-bold text-[#00A896]">
                                {orgData.cooHead.score}/100
                              </span>
                            </p>
                          </div>
                        </button>
                      )}
                    </div>

                    {filteredOperational.map((div) => {
                      const isExp = !!expanded[div.id];
                      const spv = div.supervisor;

                      return (
                        <div key={div.id} className="border-b border-gray-100 last:border-b-0 pb-6 last:pb-0">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-xs font-bold text-gray-700">{div.name}</h3>
                            <span className="text-xs font-bold text-[#00A896]">
                              Skor Divisi: {div.divisionScore}/100
                            </span>
                          </div>

                          {/* Supervisor / Division Header Row */}
                          <div className="bg-white rounded-lg p-2 hover:bg-gray-50/60 transition-colors">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => setExpanded((p) => ({ ...p, [div.id]: !p[div.id] }))}
                                  className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                >
                                  {isExp ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                </button>
                                {spv ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedMember(spv)}
                                    className="flex items-center gap-2.5 text-left cursor-pointer group"
                                  >
                                    <img
                                      src={safeAvatar(spv.avatarUrl)}
                                      alt={spv.name}
                                      className="w-9 h-9 rounded-full object-cover border border-gray-200"
                                    />
                                    <div>
                                      <p className="text-xs font-bold text-gray-900 group-hover:text-teal-700">
                                        {spv.name}
                                      </p>
                                      <p className="text-[11px] text-gray-500">
                                        {spv.workerId} • {spv.jobTitle}
                                      </p>
                                    </div>
                                  </button>
                                ) : (
                                  <span className="text-xs text-gray-500">
                                    {div.members.length} anggota aktif
                                  </span>
                                )}
                              </div>

                              <span className="text-[11px] text-gray-500">
                                {div.members.length} staff di bawah divisi ini
                              </span>
                            </div>
                          </div>

                          {/* Expanded Staff Rows */}
                          {isExp && div.members.length > 0 && (
                            <div className="mt-2 pl-6 sm:pl-8 space-y-2 border-l-2 border-teal-100 ml-3">
                              {div.members.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => setSelectedMember(m)}
                                  className="w-full text-left bg-gray-50/70 hover:bg-teal-50/40 rounded-lg p-3 transition-colors cursor-pointer"
                                >
                                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                                    <div className="lg:col-span-4 flex items-center gap-3">
                                      <img
                                        src={safeAvatar(m.avatarUrl)}
                                        alt={m.name}
                                        className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold text-gray-900 truncate">
                                          {m.name}
                                        </p>
                                        <p className="text-[11px] text-gray-500 truncate">
                                          {m.workerId} • {m.jobTitle} •{" "}
                                          <span className="font-bold text-[#00A896]">
                                            Skor {m.score ?? 0}/100
                                          </span>
                                        </p>
                                      </div>
                                    </div>

                                    <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
                                      {m.components.slice(0, 4).map((c) => (
                                        <div key={c.label} className="flex flex-col">
                                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider truncate">
                                            {c.label} ({c.weight}%)
                                          </span>
                                          <span className="text-xs font-bold text-gray-900">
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
                  </section>
                )}

                {/* BLOK B: PRODUCT, TECH & BUSINESS DI BAWAH CEO */}
                {filteredDirect.length > 0 && (
                  <section className="bg-white border border-gray-200/90 rounded-xl p-5 sm:p-6 shadow-2xs space-y-6">
                    <div className="border-b border-gray-100 pb-4">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 bg-cyan-50 px-2.5 py-1 rounded-full">
                        Direct Report CEO
                      </span>
                      <h2 className="text-base font-bold text-gray-900 mt-1.5">
                        Product, Tech & Business Teams
                      </h2>
                    </div>

                    {filteredDirect.map((div) => {
                      const isExp = !!expanded[div.id];
                      return (
                        <div key={div.id} className="border-b border-gray-100 last:border-b-0 pb-6 last:pb-0">
                          <div className="flex items-center justify-between mb-3">
                            <button
                              type="button"
                              onClick={() => setExpanded((p) => ({ ...p, [div.id]: !p[div.id] }))}
                              className="flex items-center gap-2 text-xs font-bold text-gray-700 hover:text-gray-900 cursor-pointer"
                            >
                              {isExp ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                              <span>{div.name}</span>
                              <span className="text-[11px] font-medium text-gray-400">
                                ({div.members.length} anggota)
                              </span>
                            </button>
                          </div>

                          {isExp && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-2 sm:pl-6">
                              {div.members.length === 0 ? (
                                <p className="text-xs text-gray-400 py-2">
                                  Tidak ada anggota yang cocok dengan pencarian.
                                </p>
                              ) : (
                                div.members.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => setSelectedMember(m)}
                                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200/80 bg-gray-50/50 hover:bg-teal-50/40 hover:border-teal-200 transition-all text-left cursor-pointer"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <img
                                        src={safeAvatar(m.teamPhotoUrl || m.avatarUrl)}
                                        alt={m.name}
                                        className="w-11 h-11 rounded-full object-cover border border-gray-200 shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                                          {m.name}
                                        </p>
                                        <p className="text-[11px] text-gray-500 truncate">
                                          {m.workerId} • {m.jobTitle}
                                        </p>
                                        <p className="text-[11px] text-gray-400 truncate">
                                          {m.email || "-"}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex flex-col items-end gap-1 shrink-0">
                                      <span
                                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                          m.showOnTeamPage
                                            ? "bg-emerald-50 text-emerald-700"
                                            : "bg-gray-100 text-gray-500"
                                        }`}
                                      >
                                        {m.showOnTeamPage ? "Tampil di /team" : "Draft"}
                                      </span>
                                      {m.linkedinUrl && (
                                        <span className="text-[10px] text-[#0A66C2] font-semibold">
                                          LinkedIn
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </section>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modal Detail Pegawai */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <img
                  src={safeAvatar(selectedMember.avatarUrl || selectedMember.teamPhotoUrl)}
                  alt={selectedMember.name}
                  className="w-11 h-11 rounded-full object-cover border border-gray-200"
                />
                <div>
                  <h3 className="text-sm font-bold text-gray-900">{selectedMember.name}</h3>
                  <p className="text-xs text-teal-700 font-semibold">
                    {selectedMember.workerId} • {selectedMember.jobTitle}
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
                    Login terakhir:{" "}
                    {selectedMember.lastLoginAt
                      ? new Date(selectedMember.lastLoginAt).toLocaleDateString("id-ID")
                      : "Belum ada"}
                  </span>
                </div>
              </div>

              {selectedMember.score !== null && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-800">Skor Performa Bulan Ini</span>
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
                    Bio / Profil Web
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
                  <span>Buka Profil LinkedIn</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
