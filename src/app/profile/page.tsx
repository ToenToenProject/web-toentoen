"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { BASE_URL } from "@/constants/api/admin/login";
import { logoutUser, checkSession } from "@/services/authService";
import { OperationalTopBar } from "@/components/layout/OperationalTopBar";
import type { CmoRoleTab } from "@/components/cmo/CmoRoleSwitcher";
import AdminSidebar from "@/components/layout/admin/AdminSidebar";
import SPVSidebar from "@/components/layout/admin/supervisor/SPVSidebar";
import { SalesSidebar } from "@/components/sales/SalesSidebar";
import { SmSidebar } from "@/components/social-media/SmSidebar";
import { CmoSidebar } from "@/components/cmo/CmoSidebar";
import { ImageCropModal } from "@/components/ui/ImageCropModal";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { ProfilePageSkeleton } from "@/components/ui/Skeleton";
import { DIVISIONS } from "@/constants/team";
import { getDashboardPathByRole } from "@/utils/roleRedirect";
import { isZulhanAccount } from "@/hooks/usePermission";
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Save,
  User as UserIcon,
  UserCircle,
  LayoutGrid,
  Clock,
  Briefcase,
  Eye,
  Phone,
  MapPin,
  ShieldCheck,
  Image as ImageIcon,
} from "lucide-react";

const LinkedInIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden="true">
    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
  </svg>
);

const CrownIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-4 w-4"
    aria-hidden="true"
  >
    <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8z" />
    <path d="M5 19h14" />
  </svg>
);

interface TeamProfileData {
  id: string;
  workerId: string;
  email: string | null;
  name: string;
  role: string;
  roleLabel: string;
  jobTitle: string;
  teamJobTitle: string;
  phone: string;
  address: string;
  canPublishToTeam: boolean;
  division: string;
  avatarUrl: string;
  teamPhotoUrl: string;
  bio: string;
  linkedinUrl: string;
  showOnTeamPage: boolean;
}

const PUBLIC_TEAM_ROLES = [
  "C_LEVEL",
  "CEO",
  "COO",
  "BUSINESS_TEAM",
  "IT_TEAM",
  "DESIGN_TEAM",
  "QA_TEAM",
];

const STARTER_AVATAR = "/assets/avatars/starter-photo-profile.jpg";

export default function TeamProfilePage() {
  const router = useRouter();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const teamPhotoInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingTeamPhoto, setUploadingTeamPhoto] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Crop modal state
  const [cropState, setCropState] = useState<{
    isOpen: boolean;
    target: "avatar" | "teamPhoto";
    imageSrc: string | null;
  }>({
    isOpen: false,
    target: "teamPhoto",
    imageSrc: null,
  });

  const [profile, setProfile] = useState<TeamProfileData>({
    id: "",
    workerId: "",
    email: "",
    name: "",
    role: "",
    roleLabel: "",
    jobTitle: "",
    teamJobTitle: "",
    phone: "",
    address: "",
    canPublishToTeam: false,
    division: "Business Team",
    avatarUrl: "",
    teamPhotoUrl: "",
    bio: "",
    linkedinUrl: "",
    showOnTeamPage: false,
  });

  type ProfileRoleContext = "admin-spv" | "admin-staff" | "sales" | "social-media" | "ceo" | "cmo";
  const [roleContext, setRoleContext] = useState<ProfileRoleContext | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const validContexts: ProfileRoleContext[] = [
      "admin-spv",
      "admin-staff",
      "sales",
      "social-media",
      "ceo",
      "cmo",
    ];
    const fromParam = new URLSearchParams(window.location.search).get("from") as ProfileRoleContext | null;
    if (fromParam && validContexts.includes(fromParam)) {
      setRoleContext(fromParam);
      sessionStorage.setItem("profile_role_context", fromParam);
      return;
    }

    if (document.referrer) {
      try {
        const refPath = new URL(document.referrer).pathname;
        let inferred: ProfileRoleContext | null = null;
        if (refPath.startsWith("/admin/supervisor")) inferred = "admin-spv";
        else if (refPath.startsWith("/admin/staff")) inferred = "admin-staff";
        else if (refPath.startsWith("/sales")) inferred = "sales";
        else if (refPath.startsWith("/social-media")) inferred = "social-media";
        else if (refPath.startsWith("/ceo")) inferred = "ceo";
        else if (refPath.startsWith("/coo") || refPath.startsWith("/cmo")) inferred = "cmo";
        if (inferred) {
          setRoleContext(inferred);
          sessionStorage.setItem("profile_role_context", inferred);
          return;
        }
      } catch {
        // Ignore invalid referrer URL
      }
    }

    const saved = sessionStorage.getItem("profile_role_context") as ProfileRoleContext | null;
    if (saved && validContexts.includes(saved)) {
      setRoleContext(saved);
    }
  }, []);

  const getAuthHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return {
      "Content-Type": "application/json",
      ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const syncCachedUser = (data: TeamProfileData) => {
    try {
      const cached = localStorage.getItem("user");
      if (cached) {
        const parsed = JSON.parse(cached);
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...parsed,
            name: data.name,
            jobTitle: data.jobTitle,
            phone: data.phone,
            address: data.address,
            avatarUrl: data.avatarUrl,
          })
        );
      }
    } catch {}
  };

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const sessionUser = await checkSession();
        if (!sessionUser) {
          router.replace("/login");
          return;
        }

        const res = await fetch(`${BASE_URL}/users/me/profile`, {
          credentials: "include",
          headers: getAuthHeaders(),
        });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && json.success && json.data) {
          setProfile({
            ...json.data,
            bio: json.data.bio || "",
          });
        } else if (active) {
          const roleUpper = String(sessionUser.role || "").toUpperCase();
          setProfile((prev) => ({
            ...prev,
            id: sessionUser.id || "",
            workerId: sessionUser.workerId || "",
            email: sessionUser.email || "",
            name: sessionUser.name || "",
            role: sessionUser.role || "",
            roleLabel: sessionUser.roleLabel || sessionUser.role || "",
            jobTitle: sessionUser.jobTitle || "",
            teamJobTitle: sessionUser.jobTitle || "",
            phone: sessionUser.phone || "",
            address: sessionUser.address || "",
            canPublishToTeam: PUBLIC_TEAM_ROLES.includes(roleUpper),
          }));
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

  const openCropForFile = (e: React.ChangeEvent<HTMLInputElement>, target: "avatar" | "teamPhoto") => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setCropState({
      isOpen: true,
      target,
      imageSrc: objectUrl,
    });
    e.target.value = "";
  };

  const closeCropModal = () => {
    if (cropState.imageSrc) {
      URL.revokeObjectURL(cropState.imageSrc);
    }
    setCropState({ isOpen: false, target: "teamPhoto", imageSrc: null });
  };

  const handleCroppedUpload = async (blob: Blob) => {
    const target = cropState.target;
    closeCropModal();

    const isAvatar = target === "avatar";
    if (isAvatar) setUploadingAvatar(true);
    else setUploadingTeamPhoto(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      const fieldName = isAvatar ? "avatar" : "teamPhoto";
      const fileName = isAvatar ? "avatar-cropped.jpg" : "team-photo-cropped.jpg";
      formData.append(fieldName, blob, fileName);

      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const endpoint = isAvatar ? `${BASE_URL}/users/me/avatar` : `${BASE_URL}/users/me/team-photo`;

      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Failed to upload image.");
      }
      if (json.data) {
        setProfile((prev) => ({ ...prev, ...json.data }));
        if (isAvatar) syncCachedUser(json.data);
      }
      setFeedback({
        type: "success",
        text: isAvatar
          ? "Internal profile photo cropped and uploaded successfully!"
          : "Public web image (/team) cropped (4:5) and uploaded successfully!",
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Failed to upload image." });
    } finally {
      if (isAvatar) setUploadingAvatar(false);
      else setUploadingTeamPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const payload: Record<string, any> = {
        name: profile.name,
        phone: profile.phone,
        address: profile.address,
      };

      if (canPublishToTeam) {
        payload.division = profile.division;
        payload.teamJobTitle = profile.teamJobTitle;
        payload.bio = profile.bio;
        payload.linkedinUrl = profile.linkedinUrl;
        payload.showOnTeamPage = profile.showOnTeamPage;
      } else {
        payload.jobTitle = profile.jobTitle;
      }

      const res = await fetch(`${BASE_URL}/users/me/profile`, {
        method: "PUT",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Failed to save profile.");
      }
      if (json.data) {
        setProfile((prev) => ({ ...prev, ...json.data }));
        syncCachedUser(json.data);
      }
      setFeedback({
        type: "success",
        text: canPublishToTeam
          ? "Profile saved and synced to the /team page!"
          : "Your internal profile details have been saved.",
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "An error occurred while saving your profile." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <ProfilePageSkeleton />;
  }

  const canPublishToTeam =
    profile.canPublishToTeam || PUBLIC_TEAM_ROLES.includes(String(profile.role || "").toUpperCase());
  const dashboardPath = getDashboardPathByRole(profile.role);
  const hasSeparateDashboard = dashboardPath !== "/profile";
  const previewAvatar = profile.avatarUrl || STARTER_AVATAR;
  const previewTeamPhoto = profile.teamPhotoUrl || profile.avatarUrl || STARTER_AVATAR;
  const isZulhan = isZulhanAccount(profile);
  const effectiveDashboardPath = isZulhan ? "/ceo" : dashboardPath;
  const showDashboardLink = hasSeparateDashboard || isZulhan;

  const normalizedRole = (profile.role || "").toUpperCase();
  const canSwitchRoleContext =
    isZulhan || ["C_LEVEL", "CMO", "CEO", "COO"].includes(normalizedRole);

  const effectiveRoleContext: ProfileRoleContext | null = canSwitchRoleContext
    ? roleContext
    : null;

  const activeTopBarTab: CmoRoleTab = (() => {
    if (effectiveRoleContext === "admin-spv" || effectiveRoleContext === "admin-staff") {
      return "admin";
    }
    if (effectiveRoleContext === "sales") return "sales";
    if (effectiveRoleContext === "social-media") return "social-media";
    if (effectiveRoleContext === "ceo") return "ceo";
    if (effectiveRoleContext === "cmo") return "cmo";
    if (["ADMIN_SPV", "ADMIN", "STAFF"].includes(normalizedRole)) return "admin";
    if (["SALES", "SALES_SPV"].includes(normalizedRole)) return "sales";
    if (normalizedRole === "CONTENT_CREATOR") return "social-media";
    if (normalizedRole === "CEO") return "ceo";
    return "cmo";
  })();

  const renderCeoSidebar = () => (
    <aside className="fixed inset-x-0 bottom-0 z-40 flex h-16 w-full shrink-0 select-none items-center border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:z-20 md:h-screen md:w-16 md:flex-col md:gap-6 md:border-r md:border-t-0 md:py-4">
      <Link href="/ceo" className="w-10 h-10 hidden md:flex items-center justify-center">
        <Image
          src="/assets/logo/toentoen-logo.png"
          alt="ToenToen Logo"
          width={40}
          height={40}
          className="w-10 h-10 rounded-xl object-contain shadow-xs"
        />
      </Link>
      <nav className="flex w-full flex-row items-center justify-around text-gray-400 md:w-auto md:flex-col md:justify-start md:gap-4">
        <Link
          href="/ceo"
          aria-label="CEO Organization Directory"
          className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 text-gray-400 hover:bg-teal-50/40 hover:text-[#007A74] transition-colors"
        >
          <LayoutGrid className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-none md:hidden">CEO</span>
          <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
            CEO Organization Directory
          </span>
        </Link>
        <Link
          href="/work-hours?from=ceo"
          aria-label="Work Hours"
          className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 text-gray-400 hover:bg-teal-50/40 hover:text-[#007A74] transition-colors"
        >
          <Clock className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-none md:hidden">Work Hours</span>
          <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
            Work Hours &amp; Attendance
          </span>
        </Link>
        <Link
          href="/profile?from=ceo"
          aria-label="My Profile"
          className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70 transition-colors"
        >
          <UserCircle className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-none md:hidden">Profile</span>
          <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
            My Profile
          </span>
        </Link>
      </nav>
    </aside>
  );

  const renderRoleSidebar = () => {
    if (effectiveRoleContext === "admin-spv") {
      return <SPVSidebar />;
    }
    if (effectiveRoleContext === "admin-staff") {
      return <AdminSidebar />;
    }
    if (effectiveRoleContext === "sales") {
      return (
        <SalesSidebar
          currentView="dashboard"
          onNavigate={() => router.push("/sales/supervisor")}
        />
      );
    }
    if (effectiveRoleContext === "social-media") {
      return (
        <SmSidebar
          currentView="dashboard"
          onNavigate={() => router.push("/social-media")}
        />
      );
    }
    if (effectiveRoleContext === "ceo") {
      return renderCeoSidebar();
    }
    if (effectiveRoleContext === "cmo") {
      return (
        <CmoSidebar
          currentView="dashboard"
          onNavigate={() => router.push("/coo")}
        />
      );
    }

    if (normalizedRole === "ADMIN_SPV") {
      return <SPVSidebar />;
    }
    if (normalizedRole === "ADMIN" || normalizedRole === "STAFF") {
      return <AdminSidebar />;
    }
    if (normalizedRole === "SALES" || normalizedRole === "SALES_SPV") {
      return (
        <SalesSidebar
          currentView="dashboard"
          onNavigate={() => router.push(dashboardPath)}
        />
      );
    }
    if (normalizedRole === "CONTENT_CREATOR") {
      return (
        <SmSidebar
          currentView="dashboard"
          onNavigate={() => router.push("/social-media")}
        />
      );
    }
    if (normalizedRole === "CEO") {
      return renderCeoSidebar();
    }
    if (["C_LEVEL", "CMO", "COO"].includes(normalizedRole)) {
      return (
        <CmoSidebar
          currentView="dashboard"
          onNavigate={() => router.push("/coo")}
        />
      );
    }
    return (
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
        <nav className="flex w-full flex-row items-center justify-around text-gray-400 md:w-auto md:flex-col md:justify-start md:gap-4">
          {showDashboardLink && (
            <Link
              href={effectiveDashboardPath}
              aria-label="Dashboard"
              className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 text-gray-400 hover:bg-teal-50/40 hover:text-[#007A74] transition-colors"
            >
              <LayoutGrid className="h-5 w-5" />
              <span className="text-[10px] font-medium leading-none md:hidden">Dashboard</span>
              <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
                {isZulhan ? "CEO Organization Directory" : "Dashboard"}
              </span>
            </Link>
          )}
          <Link
            href="/profile"
            aria-label="Profile"
            className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70 transition-colors"
          >
            <UserCircle className="h-5 w-5" />
            <span className="text-[10px] font-medium leading-none md:hidden">Profile</span>
            <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
              My Profile
            </span>
          </Link>
        </nav>
      </aside>
    );
  };

  return (
    <div className="flex h-[100dvh] w-full bg-[#F9FAFB] font-sans text-gray-800 overflow-hidden">
      {renderRoleSidebar()}

      {/* Main Content */}
      <div className="flex-1 h-[100dvh] overflow-y-auto overflow-x-hidden min-w-0 pb-24 md:pb-12">
        <div className="max-w-7xl mx-auto">
          <OperationalTopBar
            activeTab={activeTopBarTab}
            name={profile.name || "Team Member"}
            role={profile.jobTitle || profile.roleLabel || profile.role}
            avatarUrl={profile.avatarUrl}
            onLogout={() => logoutUser()}
          />

          <div className="px-3 sm:px-4 mt-2 max-w-4xl mx-auto">
            {/* Personal Data Management Form */}
            <form
              onSubmit={handleSave}
              className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg sm:text-xl font-bold text-gray-900">
                    {canPublishToTeam ? "Team Web Profile Management" : "My Profile (Internal)"}
                  </h1>
                  <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                    {canPublishToTeam ? (
                      <>
                        Manage your internal profile &amp; public appearance on{" "}
                        <Link href="/team" target="_blank" className="text-teal-600 font-semibold hover:underline">
                          /team
                        </Link>
                        .
                      </>
                    ) : (
                      "Manage your internal account details (not displayed on /team)."
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canPublishToTeam && (
                    <Link
                      href="/team"
                      target="_blank"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View Team Page</span>
                    </Link>
                  )}
                </div>
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-xl text-xs sm:text-sm flex items-center gap-2 border ${
                    feedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}
                >
                  {feedback.type === "success" && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Account Profile Photo (Internal / Topbar) - 1:1 Crop */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-gray-50 border border-gray-200/80">
                <div className="relative w-20 h-20 rounded-full overflow-hidden bg-gray-200 border border-gray-300 shrink-0">
                  <img
                    src={previewAvatar}
                    alt={profile.name || "Profile Photo"}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-2 flex-1">
                  <div>
                    <p className="text-xs font-semibold text-gray-800">
                      Account Profile Photo
                    </p>
                    <p className="text-[11px] text-gray-500">
                      1:1 ratio (400×400 px) for your internal dashboard avatar.
                    </p>
                  </div>
                  <div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => openCropForFile(e, "avatar")}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-gray-100 border border-gray-300 text-xs font-semibold text-gray-800 cursor-pointer disabled:opacity-50"
                    >
                      {uploadingAvatar ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5 text-teal-600" />
                      )}
                      <span>{uploadingAvatar ? "Uploading..." : "Upload & Crop Photo"}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Basic Info (All Roles) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Full Name *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                      placeholder="e.g., Budi Santoso"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    {canPublishToTeam ? "Account Title (Internal)" : "Role at ToenToen"}
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      disabled={canPublishToTeam}
                      value={canPublishToTeam ? (profile.jobTitle || profile.roleLabel) : profile.jobTitle}
                      onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
                      placeholder={profile.roleLabel || "e.g., Customer Support Specialist"}
                      className={`w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                        canPublishToTeam ? "bg-gray-100 text-gray-500 cursor-not-allowed" : ""
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Phone / WhatsApp Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      placeholder="0812xxxxxxxx"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Address / Location
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={profile.address}
                      onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                      placeholder="South Jakarta"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
              </div>

              {!canPublishToTeam && (
                <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-3.5 flex items-center gap-3 text-xs text-gray-600">
                  <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-800">Internal Account:</span>{" "}
                    Email <span className="font-mono">{profile.email || "-"}</span> • Role{" "}
                    <span className="font-semibold">{profile.roleLabel || profile.role}</span>
                  </div>
                </div>
              )}

              {/* Public /team Page Section (Business/IT/Design/QA/Leadership only) */}
              {canPublishToTeam && (
                <div className="border-t border-gray-100 pt-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-teal-600" />
                    <h2 className="text-sm font-bold text-gray-900">
                      Public Website Appearance (/team)
                    </h2>
                  </div>

                  {/* Live Preview Identical to /team View */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      <Eye className="w-3.5 h-3.5 text-teal-600" />
                      <span>Live Preview on /team</span>
                    </div>

                    <div className="relative overflow-hidden rounded-2xl bg-[#0d4f47] p-5 sm:p-6 text-white shadow-lg border border-white/10">
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          backgroundImage:
                            "repeating-linear-gradient(115deg, transparent 0 140px, rgba(255, 255, 255, 0.07) 140px 220px)",
                        }}
                      />

                      <div className="relative z-10 flex flex-col sm:flex-row items-center gap-5">
                        <div className="shrink-0 flex justify-center">
                          <div
                            className="rounded-2xl overflow-hidden shadow-xl ring-4 ring-[#00c2a8]/35 bg-gray-900 relative"
                            style={{
                              width: "180px",
                              height: "225px",
                              aspectRatio: "4 / 5",
                            }}
                          >
                            <img
                              src={previewTeamPhoto}
                              alt={profile.name || "Preview"}
                              className="w-full h-full object-cover object-center"
                            />
                          </div>
                        </div>

                        <div className="w-full flex-1 min-w-0 flex flex-col justify-center text-center sm:text-left">
                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00c2a8]/20 px-3 py-1 text-xs font-bold text-[#5fd9c4] ring-1 ring-[#00c2a8]/40">
                              <CrownIcon />
                              <span>{profile.division || "Business Team"}</span>
                            </span>
                          </div>

                          <h3 className="text-xl sm:text-2xl font-extrabold text-white mb-1 tracking-tight">
                            {profile.name || "Full Name"}
                          </h3>
                          <p className="text-sm font-semibold text-[#5fd9c4] mb-3">
                            {profile.teamJobTitle || profile.jobTitle || profile.roleLabel || "Job Title"}
                          </p>

                          <blockquote className="rounded-xl bg-white/10 p-3.5 border-l-4 border-[#00c2a8] mb-4 backdrop-blur-xs text-left">
                            <p className="text-xs italic text-teal-100 leading-relaxed whitespace-pre-line">
                              {profile.bio || "Your bio / quote will appear here."}
                            </p>
                          </blockquote>

                          {profile.linkedinUrl && (
                            <div className="flex items-center justify-center sm:justify-start">
                              <a
                                href={profile.linkedinUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 rounded-full bg-[#00c2a8] px-4 py-1.5 text-xs font-bold text-white shadow-md hover:bg-[#00a892] transition-colors"
                              >
                                <LinkedInIcon className="w-3.5 h-3.5" />
                                <span>LinkedIn Profile</span>
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Web Display Image (/team) - Fixed 4:5 (600x750) Crop */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-teal-50/40 border border-teal-200/70">
                    <div
                      className="rounded-xl overflow-hidden bg-gray-200 border border-teal-200 shrink-0"
                      style={{ width: "96px", height: "120px" }}
                    >
                      <img
                        src={previewTeamPhoto}
                        alt={profile.name || "Team Photo"}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-2 flex-1">
                      <div>
                        <p className="text-xs font-semibold text-gray-800">
                          Team Page Photo (/team)
                        </p>
                        <p className="text-[11px] text-gray-500">
                          4:5 ratio (600×750 px) for the public profile card.
                        </p>
                      </div>
                      <div>
                        <input
                          ref={teamPhotoInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => openCropForFile(e, "teamPhoto")}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => teamPhotoInputRef.current?.click()}
                          disabled={uploadingTeamPhoto}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-teal-50 border border-teal-300 text-xs font-semibold text-teal-800 cursor-pointer disabled:opacity-50"
                        >
                          {uploadingTeamPhoto ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Camera className="w-3.5 h-3.5 text-teal-600" />
                          )}
                          <span>{uploadingTeamPhoto ? "Uploading..." : "Upload & Crop Photo"}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Public Title / Role (/team) *
                      </label>
                      <div className="relative">
                        <Briefcase className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={profile.teamJobTitle}
                          onChange={(e) => setProfile({ ...profile, teamJobTitle: e.target.value })}
                          placeholder="e.g., Founder & CEO / Partnership Lead / Fullstack Developer"
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    </div>

                    <CustomSelect
                      label="Team Page Division"
                      value={profile.division}
                      onChange={(val) => setProfile({ ...profile, division: val })}
                      options={DIVISIONS.map((div) => ({
                        value: div,
                        label: div,
                      }))}
                    />

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        LinkedIn Profile URL
                      </label>
                      <div className="relative">
                        <LinkedInIcon className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                        <input
                          type="url"
                          value={profile.linkedinUrl}
                          onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                          placeholder="https://www.linkedin.com/in/username"
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Bio / Quote
                    </label>
                    <textarea
                      rows={4}
                      value={profile.bio}
                      onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                      placeholder="Write a short bio or quote to display on your /team profile..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
                {canPublishToTeam ? (
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={profile.showOnTeamPage}
                      onChange={(e) => setProfile({ ...profile, showOnTeamPage: e.target.checked })}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-gray-300"
                    />
                    <span className="text-xs sm:text-sm font-medium text-gray-700">
                      Show my profile on the public <strong>/team</strong> page
                    </span>
                  </label>
                ) : (
                  <span className="text-xs text-gray-400">
                    Your details are securely saved for ToenToen internal systems.
                  </span>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 bg-[#00c2a8] hover:bg-[#00aa93] disabled:opacity-60 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{saving ? "Saving..." : "Save Profile"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Fixed-Size Image Crop Modal */}
      <ImageCropModal
        isOpen={cropState.isOpen}
        imageSrc={cropState.imageSrc}
        aspectRatio={cropState.target === "avatar" ? 1 : 4 / 5}
        outputWidth={cropState.target === "avatar" ? 400 : 600}
        outputHeight={cropState.target === "avatar" ? 400 : 750}
        title={
          cropState.target === "avatar"
            ? "Crop Profile Photo (1:1)"
            : "Crop /team Web Photo (4:5)"
        }
        onClose={closeCropModal}
        onCropComplete={handleCroppedUpload}
      />
    </div>
  );
}
