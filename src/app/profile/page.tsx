"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BASE_URL } from "@/constants/api/admin/login";
import { logoutUser, checkSession } from "@/services/authService";
import { OperationalTopBar } from "@/components/layout/OperationalTopBar";
import { DIVISIONS } from "@/constants/team";
import { getDashboardPathByRole } from "@/utils/roleRedirect";
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Save,
  User as UserIcon,
  Quote,
  Briefcase,
  Eye,
  Phone,
  MapPin,
  ArrowLeft,
  ShieldCheck,
  Image as ImageIcon,
} from "lucide-react";

const LinkedInIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden="true">
    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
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
  phone: string;
  address: string;
  canPublishToTeam: boolean;
  division: string;
  avatarUrl: string;
  teamPhotoUrl: string;
  quoteHighlight: string;
  quoteRest: string;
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

  const [profile, setProfile] = useState<TeamProfileData>({
    id: "",
    workerId: "",
    email: "",
    name: "",
    role: "",
    roleLabel: "",
    jobTitle: "",
    phone: "",
    address: "",
    canPublishToTeam: false,
    division: "Business Team",
    avatarUrl: "",
    teamPhotoUrl: "",
    quoteHighlight: "",
    quoteRest: "",
    bio: "",
    linkedinUrl: "",
    showOnTeamPage: false,
  });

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
          setProfile(json.data);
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

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("avatar", file);
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

      const res = await fetch(`${BASE_URL}/users/me/avatar`, {
        method: "POST",
        credentials: "include",
        headers: token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Gagal mengunggah foto profil.");
      }
      if (json.data) {
        setProfile(json.data);
        syncCachedUser(json.data);
      }
      setFeedback({ type: "success", text: "Foto profil internal berhasil diunggah ke S3!" });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Gagal mengunggah foto profil." });
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const handleTeamPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingTeamPhoto(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("teamPhoto", file);
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

      const res = await fetch(`${BASE_URL}/users/me/team-photo`, {
        method: "POST",
        credentials: "include",
        headers: token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Gagal mengunggah gambar tampilan web.");
      }
      if (json.data) {
        setProfile(json.data);
      }
      setFeedback({ type: "success", text: "Gambar tampilan web (/team) berhasil diunggah ke S3!" });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Gagal mengunggah gambar tampilan web." });
    } finally {
      setUploadingTeamPhoto(false);
      if (teamPhotoInputRef.current) teamPhotoInputRef.current.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const payload: Record<string, any> = {
        name: profile.name,
        jobTitle: profile.jobTitle,
        phone: profile.phone,
        address: profile.address,
        avatarUrl: profile.avatarUrl,
      };

      if (canPublishToTeam) {
        payload.division = profile.division;
        payload.teamPhotoUrl = profile.teamPhotoUrl;
        payload.quoteHighlight = profile.quoteHighlight;
        payload.quoteRest = profile.quoteRest;
        payload.bio = profile.bio;
        payload.linkedinUrl = profile.linkedinUrl;
        payload.showOnTeamPage = profile.showOnTeamPage;
      }

      const res = await fetch(`${BASE_URL}/users/me/profile`, {
        method: "PUT",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || "Gagal menyimpan profil.");
      }
      if (json.data) {
        setProfile(json.data);
        syncCachedUser(json.data);
      }
      setFeedback({
        type: "success",
        text: canPublishToTeam
          ? "Data profil tim berhasil disimpan dan akan tampil di halaman /team!"
          : "Data profil internal Anda berhasil disimpan.",
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Terjadi kesalahan saat menyimpan profil." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9FAFB] flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
          <span>Memuat profil Anda...</span>
        </div>
      </div>
    );
  }

  const canPublishToTeam =
    profile.canPublishToTeam || PUBLIC_TEAM_ROLES.includes(String(profile.role || "").toUpperCase());
  const dashboardPath = getDashboardPathByRole(profile.role);
  const hasSeparateDashboard = dashboardPath !== "/profile";
  const previewAvatar = profile.avatarUrl || STARTER_AVATAR;
  const previewTeamPhoto = profile.teamPhotoUrl || profile.avatarUrl || STARTER_AVATAR;

  return (
    <div className="min-h-screen bg-[#F9FAFB] pb-12">
      <div className="max-w-7xl mx-auto">
        <OperationalTopBar
          activeTab="cmo"
          name={profile.name || "Anggota Tim"}
          role={profile.jobTitle || profile.roleLabel || profile.role}
          avatarUrl={profile.avatarUrl}
          onLogout={() => logoutUser()}
          rightSlot={
            <div className="flex items-center gap-2">
              {hasSeparateDashboard && (
                <Link
                  href={dashboardPath}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 px-3 py-2 rounded-lg transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Kembali ke Dashboard</span>
                </Link>
              )}
              {canPublishToTeam && (
                <Link
                  href="/team"
                  target="_blank"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-2 rounded-lg transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Lihat Halaman Team</span>
                </Link>
              )}
            </div>
          }
        />

        <div
          className={`px-3 sm:px-4 mt-2 ${
            canPublishToTeam
              ? "grid grid-cols-1 lg:grid-cols-12 gap-6"
              : "max-w-3xl mx-auto"
          }`}
        >
          {/* Form Manajemen Data Diri */}
          <form
            onSubmit={handleSave}
            className={`${
              canPublishToTeam ? "lg:col-span-7" : ""
            } bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-gray-900">
                  {canPublishToTeam ? "Manajemen Profil Web Tim" : "Profil Saya (Internal)"}
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  {canPublishToTeam ? (
                    <>
                      Kelola foto profil akun internal dan data diri Anda yang akan ditampilkan pada halaman publik{" "}
                      <Link href="/team" target="_blank" className="text-teal-600 font-semibold hover:underline">
                        /team
                      </Link>{" "}
                      ToenToen.
                    </>
                  ) : (
                    "Kelola data diri internal akun Anda. Informasi ini tersimpan khusus untuk sistem internal dan tidak dipublikasikan ke halaman /team."
                  )}
                </p>
              </div>
              <span className="text-[11px] font-mono font-semibold bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md shrink-0">
                {profile.workerId || profile.role}
              </span>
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

            {/* Foto Profil Akun (Internal / Topbar) */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-gray-50 border border-gray-200/80">
              <div className="relative w-20 h-20 rounded-full overflow-hidden bg-gray-200 border border-gray-300 shrink-0">
                <img
                  src={previewAvatar}
                  alt={profile.name || "Foto Profil"}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-2 flex-1">
                <div>
                  <p className="text-xs font-semibold text-gray-800">
                    Foto Profil Akun (Internal / Topbar)
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Digunakan sebagai avatar akun di dashboard internal (maks 5MB).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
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
                    <span>{uploadingAvatar ? "Mengunggah..." : "Upload Foto Profil"}</span>
                  </button>
                </div>
                <input
                  type="url"
                  value={profile.avatarUrl}
                  onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })}
                  placeholder="URL foto profil (otomatis terisi setelah upload S3)"
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* Info Dasar (Semua Role) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  {canPublishToTeam ? "Jabatan / Role di Web *" : "Jabatan / Title"}
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required={canPublishToTeam}
                    value={profile.jobTitle}
                    onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
                    placeholder={
                      canPublishToTeam
                        ? "Contoh: Fullstack Developer / UI/UX Designer / QA Engineer"
                        : profile.roleLabel || "Contoh: Customer Support Specialist"
                    }
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Nomor HP / WhatsApp (Internal)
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
                  Alamat / Domisili (Internal)
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    placeholder="Jakarta Selatan"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            </div>

            {!canPublishToTeam && (
              <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-3.5 flex items-center gap-3 text-xs text-gray-600">
                <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                <div>
                  <span className="font-semibold text-gray-800">Akun Internal:</span>{" "}
                  Email <span className="font-mono">{profile.email || "-"}</span> • Role{" "}
                  <span className="font-semibold">{profile.roleLabel || profile.role}</span>
                </div>
              </div>
            )}

            {/* Bagian Khusus Halaman /team (Hanya untuk Business/IT/Design/QA/Leadership) */}
            {canPublishToTeam && (
              <div className="border-t border-gray-100 pt-5 space-y-4">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-teal-600" />
                  <h2 className="text-sm font-bold text-gray-900">
                    Tampilan Publik Website (/team)
                  </h2>
                </div>

                {/* Gambar Tampilan Web (/team) terpisah dari Foto Profil */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-teal-50/40 border border-teal-200/70">
                  <div className="relative w-24 h-30 rounded-xl overflow-hidden bg-gray-200 border border-teal-200 shrink-0">
                    <img
                      src={previewTeamPhoto}
                      alt={profile.name || "Foto Team"}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-2 flex-1">
                    <div>
                      <p className="text-xs font-semibold text-gray-800">
                        Gambar Tampilan di Web (/team) — Rasio 4:5 Portrait
                      </p>
                      <p className="text-[11px] text-gray-500">
                        Terpisah dari foto profil akun. Diunggah langsung ke S3 untuk halaman publik /team.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={teamPhotoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleTeamPhotoUpload}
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
                        <span>{uploadingTeamPhoto ? "Mengunggah..." : "Upload Gambar Web (/team)"}</span>
                      </button>
                    </div>
                    <input
                      type="url"
                      value={profile.teamPhotoUrl}
                      onChange={(e) => setProfile({ ...profile, teamPhotoUrl: e.target.value })}
                      placeholder="URL gambar tampilan web (otomatis terisi setelah upload S3)"
                      className="w-full text-xs px-3 py-1.5 rounded-lg border border-teal-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Divisi di Halaman Team
                    </label>
                    <select
                      value={profile.division}
                      onChange={(e) => setProfile({ ...profile, division: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {DIVISIONS.map((div) => (
                        <option key={div} value={div}>
                          {div}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      URL Profil LinkedIn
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Kutipan Utama (Highlight)
                    </label>
                    <div className="relative">
                      <Quote className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={profile.quoteHighlight}
                        onChange={(e) => setProfile({ ...profile, quoteHighlight: e.target.value })}
                        placeholder='Contoh: "Win Together"'
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Lanjutan Kutipan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={profile.quoteRest}
                      onChange={(e) => setProfile({ ...profile, quoteRest: e.target.value })}
                      placeholder=": Kolaborasi membuka peluang tanpa batas."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Bio Singkat
                  </label>
                  <textarea
                    rows={3}
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    placeholder="Ceritakan peran dan kontribusi Anda di ToenToen..."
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
                    Tampilkan profil saya di halaman publik <strong>/team</strong>
                  </span>
                </label>
              ) : (
                <span className="text-xs text-gray-400">
                  Data tersimpan aman untuk sistem internal ToenToen.
                </span>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 bg-[#00c2a8] hover:bg-[#00aa93] disabled:opacity-60 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? "Menyimpan..." : "Simpan Profil"}</span>
              </button>
            </div>
          </form>

          {/* Live Preview Kartu di /team (Hanya untuk Public Team Roles) */}
          {canPublishToTeam && (
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500 px-1">
                <Eye className="w-4 h-4 text-teal-600" />
                <span>Preview Tampilan di Halaman /team</span>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="aspect-[4/5] w-full max-h-[360px] bg-gray-100 relative overflow-hidden">
                  <img
                    src={previewTeamPhoto}
                    alt={profile.name || "Preview"}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 text-[11px] font-bold uppercase tracking-wider bg-white/90 backdrop-blur-xs text-teal-700 px-3 py-1 rounded-full shadow-2xs">
                    {profile.division || "Business Team"}
                  </span>
                </div>

                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-extrabold text-gray-900">
                        {profile.name || "Nama Lengkap"}
                      </h3>
                      <p className="text-xs font-semibold text-teal-600 uppercase tracking-wide mt-0.5">
                        {profile.jobTitle || profile.roleLabel || "Jabatan"}
                      </p>
                    </div>
                    {profile.linkedinUrl && (
                      <a
                        href={profile.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-[#0A66C2]/10 text-[#0A66C2] hover:bg-[#0A66C2] hover:text-white transition-colors"
                        title="LinkedIn"
                      >
                        <LinkedInIcon className="w-4 h-4" />
                      </a>
                    )}
                  </div>

                  {(profile.quoteHighlight || profile.quoteRest) && (
                    <blockquote className="text-xs sm:text-sm italic text-gray-700 bg-teal-50/60 border-l-4 border-[#00c2a8] px-3 py-2 rounded-r-lg">
                      <span className="font-bold text-gray-900">{profile.quoteHighlight}</span>
                      {profile.quoteRest}
                    </blockquote>
                  )}

                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                    {profile.bio || "Bio singkat Anda akan muncul di sini setelah diisi."}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
