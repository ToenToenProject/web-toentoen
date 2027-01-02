"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { OperationalTopBar } from "@/components/layout/OperationalTopBar";
import type { CmoRoleTab } from "@/components/cmo/CmoRoleSwitcher";
import AdminSidebar from "@/components/layout/admin/AdminSidebar";
import SPVSidebar from "@/components/layout/admin/supervisor/SPVSidebar";
import { SalesSidebar } from "@/components/sales/SalesSidebar";
import { SmSidebar } from "@/components/social-media/SmSidebar";
import { CmoSidebar } from "@/components/cmo/CmoSidebar";
import { OrgChartCanvas } from "@/components/org-chart/OrgChartCanvas";

function resolveActiveTab(fromParam: string | null, role?: string | null): CmoRoleTab {
  const from = String(fromParam || "").toLowerCase();
  if (from === "coo" || from === "cmo") return "cmo";
  if (from === "ceo") return "ceo";
  if (from === "sales") return "sales";
  if (from === "social-media") return "social-media";
  if (from === "admin" || from === "admin-spv" || from === "admin-staff") return "admin";

  const r = String(role || "").toUpperCase();
  if (r === "COO" || r === "CMO" || r === "C_LEVEL") return "cmo";
  if (r === "CEO") return "ceo";
  if (r.includes("SALES")) return "sales";
  if (r === "MARKETING" || r === "MARKETING_SPV" || r === "CONTENT_CREATOR") return "social-media";
  return "admin";
}

function resolveBackHref(fromParam: string | null, role?: string | null): string {
  const from = String(fromParam || "").toLowerCase();
  if (from === "coo") return "/coo";
  if (from === "cmo") return "/cmo";
  if (from === "ceo") return "/ceo";
  if (from === "sales") return "/sales";
  if (from === "social-media") return "/social-media";
  if (from === "admin-spv") return "/admin/supervisor";
  if (from === "admin-staff") return "/admin/staff";

  const r = String(role || "").toUpperCase();
  if (r === "COO" || r === "C_LEVEL") return "/coo";
  if (r === "CMO") return "/cmo";
  if (r === "CEO") return "/ceo";
  if (r === "SALES_SPV" || r === "SALES_MARKETING_SPV") return "/sales/supervisor";
  if (r === "SALES") return "/sales/staff";
  if (r === "MARKETING" || r === "MARKETING_SPV" || r === "CONTENT_CREATOR") return "/social-media";
  if (r === "ADMIN_SPV" || r === "SUPERVISOR_ADMIN") return "/admin/supervisor";
  return "/admin/staff";
}

function OrgChartPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromParam = searchParams.get("from");
  const { user, logout } = useAuth();
  const activeTab = resolveActiveTab(fromParam, user?.role);
  const backHref = resolveBackHref(fromParam, user?.role);

  const renderCeoSidebar = () => (
    <aside className="fixed bottom-0 left-0 right-0 z-50 md:sticky md:top-0 md:bottom-auto md:h-screen w-full md:w-[76px] md:shrink-0 border-t md:border-t-0 md:border-r border-gray-200 bg-white flex flex-row md:flex-col items-center justify-around md:justify-start py-1.5 md:py-5 gap-1 md:gap-6 px-2 md:px-0">
      <div className="hidden md:flex w-10 h-10 items-center justify-center">
        <Image
          src="/assets/logo/toentoen-logo.png"
          alt="ToenToen Logo"
          width={36}
          height={36}
          className="object-contain"
        />
      </div>
      <nav className="flex flex-row md:flex-col items-center justify-around md:justify-start w-full md:w-auto gap-1 md:gap-4">
        <Link
          href="/ceo"
          aria-label="CEO Organization Directory"
          className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 text-gray-400 hover:bg-teal-50/40 hover:text-[#007A74] transition-colors"
        >
          <LayoutGrid className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-none md:hidden">CEO</span>
          <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
            CEO Executive Dashboard
          </span>
        </Link>
      </nav>
    </aside>
  );

  const renderRoleSidebar = () => {
    const from = String(fromParam || "").toLowerCase();
    const normalizedRole = String(user?.role || "").toUpperCase();

    if (from === "admin-spv") return <SPVSidebar />;
    if (from === "admin-staff") return <AdminSidebar />;
    if (from === "sales") {
      return <SalesSidebar currentView="dashboard" onNavigate={() => router.push(backHref)} />;
    }
    if (from === "social-media") {
      return <SmSidebar currentView="dashboard" onNavigate={() => router.push("/social-media")} />;
    }
    if (from === "coo" || from === "cmo") {
      return <CmoSidebar currentView="dashboard" onNavigate={() => router.push("/coo")} />;
    }
    if (from === "ceo") return renderCeoSidebar();

    if (normalizedRole === "ADMIN_SPV" || normalizedRole === "SUPERVISOR_ADMIN") {
      return <SPVSidebar />;
    }
    if (normalizedRole === "ADMIN") return <AdminSidebar />;
    if (normalizedRole.includes("SALES")) {
      return <SalesSidebar currentView="dashboard" onNavigate={() => router.push(backHref)} />;
    }
    if (normalizedRole === "MARKETING" || normalizedRole === "MARKETING_SPV" || normalizedRole === "CONTENT_CREATOR") {
      return <SmSidebar currentView="dashboard" onNavigate={() => router.push("/social-media")} />;
    }
    if (normalizedRole === "CEO") return renderCeoSidebar();
    if (normalizedRole === "COO" || normalizedRole === "CMO" || normalizedRole === "C_LEVEL") {
      return <CmoSidebar currentView="dashboard" onNavigate={() => router.push("/coo")} />;
    }
    return <AdminSidebar />;
  };

  return (
    <div className="flex h-[100dvh] w-full bg-[#F8FAFB] font-sans text-gray-800 overflow-hidden">
      {renderRoleSidebar()}
      <div className="flex-1 flex flex-col h-[100dvh] min-w-0 overflow-hidden">
        <OperationalTopBar
          activeTab={activeTab}
          name={user?.name || "Employee"}
          role={
            (user as { roleLabel?: string; jobTitle?: string } | null)?.roleLabel ||
            (user as { jobTitle?: string } | null)?.jobTitle ||
            user?.role ||
            "Staff"
          }
          avatarUrl={
            (user as { avatarUrl?: string; avatar?: string } | null)?.avatarUrl ||
            (user as { avatar?: string } | null)?.avatar ||
            null
          }
          onLogout={logout}
        />
        <main className="flex-1 flex flex-col min-h-0 overflow-hidden pb-16 md:pb-0">
          <OrgChartCanvas />
        </main>
      </div>
    </div>
  );
}

export default function OrgChartPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFB]" />}>
      <OrgChartPageContent />
    </Suspense>
  );
}
