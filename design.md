# ToenToen Web — Design System & Layout Standard (`design.md`)

Dokumen ini menetapkan **satu format desain standar** untuk seluruh halaman publik dan dashboard operasional internal pada `web-toentoen`, agar konsisten di semua fitur baru maupun pembaruan halaman yang sudah ada.

---

## 1. Identitas Visual & Design Tokens

### A. Tipografi
- **Font Utama**: `Poppins` (weights `300`, `400`, `500`, `600`, `700`, `800`) melalui `next/font/google` (`--font-poppins` di `src/app/layout.tsx` & `src/app/globals.css`).
- **Hirarki Judul**:
  - Hero Publik (`h1`): `text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight`
  - Judul Halaman Legal/Artikel (`h1`): `text-2xl sm:text-3xl font-bold text-[#007A74]`
  - Judul Halaman Dashboard (`h1`): `text-xl font-bold text-gray-900`
  - Judul Section / Card (`h2`/`h3`): `text-base sm:text-lg font-bold text-gray-900`
  - Label Metrik / Header Tabel: `text-xs font-bold uppercase tracking-wider text-gray-700`

### B. Palet Warna
| Token / Penggunaan | Hex / Class Tailwind | Keterangan |
| :--- | :--- | :--- |
| **Primary CTA (Publik)** | `#00c2a8` (hover `#00a892`) | Tombol utama landing page, Contact Us, Early Access |
| **Primary Accent (Ops)** | `#00A896` / `teal-500` (hover `#008f80` / `teal-600`) | Tombol aktif, tab aktif, tombol Log Out |
| **Brand Deep Teal** | `#083D39` | Hero banner publik, kartu merchant |
| **Brand Text / Link** | `#007A74` | Judul halaman legal, link aktif, ikon aksen |
| **Light Teal Tint** | `#e6f9f6` / `bg-teal-50` | Latar ikon, badge ringan, highlight baris terpilih |
| **Canvas Publik** | `bg-white` & `bg-slate-50` | Latar halaman publik & kartu info |
| **Canvas Dashboard Ops** | `bg-gray-50` (shell) & `bg-white` (`<main>`) | Latar workspace operasional |
| **Border Standar** | `border-gray-300` (ops) / `border-slate-200` (publik) | Konsisten di kartu, tabel, filter bar, dan header |

### C. Warna Semantik, Status Indicator & Priority Flag (3 Level)
Didefinisikan di `src/constants/api/admin/priorityFlag.ts`:
- **Hijau (`GREEN` — Biasa)**: `#22C55E`
- **Kuning (`YELLOW` — Penting)**: `#F59E0B`
- **Merah (`RED` — Terpenting)**: `#EF4444`

Status Indicator Tabel (Minimalis, Non-Pill):
- **Dilarang memakai badge pill pastel ber-border (`rounded-full bg-*-50 border-*`) pada baris tabel** karena terlihat ramai saat data ratusan.
- Gunakan **indikator titik berwarna (`w-2 h-2 rounded-full`) + teks netral (`text-xs font-medium text-gray-700`)**:
  - **Sukses / Active / Solved / Replied / Verified**: titik `bg-emerald-500`
  - **Proses / In Progress / Pending / Suspended**: titik `bg-amber-500`
  - **Menunggu / Pending Queue / Rejected / Banned**: titik `bg-rose-500`
  - **Info / New**: titik `bg-blue-500`
  - **Netral / Inactive / Archived**: titik `bg-gray-400`
- **Tag Role / Kategori Netral**: `inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700`.

### D. Radius & Elevasi
- **Header & Kartu Dashboard Ops**: `rounded-xl border border-gray-300 shadow-sm`
- **Kartu Halaman Publik**: `rounded-2xl border border-slate-200 shadow-sm` (atau `rounded-3xl` untuk CTA/Pricing banner)
- **Tombol Utama Publik**: `rounded-full px-7 py-3.5 font-bold`
- **Tombol & Input Dashboard Ops**: `rounded-lg` (atau `rounded-xl` untuk search/textarea)

---

## 2. Standar Layout Halaman Publik

Dikontrol oleh `src/components/layout/LayoutChrome.tsx` (menampilkan `Header` + `<main>` + `Footer`).

1. **Halaman Marketing / Landing** (`/`, `/about`, `/product`, `/team`, `/news`, `/contact-us`):
   - Hero section menggunakan `#083D39` (atau overlay gelap) dengan pill badge `uppercase tracking-widest text-[#5fd9c4]`.
   - Kontainer konten: `container mx-auto max-w-6xl` atau `max-w-7xl px-4 sm:px-6 lg:px-8`.
2. **Halaman Dokumen Legal / Bacaan** (`/privacy-policy`, `/terms-of-service`):
   - Latar section: `min-h-screen bg-slate-50 px-4 py-10 sm:py-16`.
   - Kartu artikel terpusat: `mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white px-8 py-10 shadow-sm sm:px-12`.

---

## 3. Standar Layout Dashboard Operasional

Berlaku untuk seluruh rute internal: `/admin/*`, `/sales/*`, `/cmo`, `/social-media`.

### A. Shell & Responsive Navigation
- **Container Luar**: `flex h-[100dvh] w-full bg-gray-50 font-sans overflow-hidden`
- **Sidebar Kiri**:
  - Desktop (`md:` ke atas): `sticky top-0 h-screen w-16 flex-col border-r border-gray-200 bg-white py-4` dengan logo `/assets/logo/toentoen-logo.png` (`40x40`).
  - Mobile (`< md`): bottom navigation bar `fixed inset-x-0 bottom-0 z-40 h-16 border-t border-gray-200 bg-white`.
- **Area Scroll Utama**:
  - Wrapper: `flex-1 h-[100dvh] overflow-y-auto overflow-x-hidden min-w-0`
  - `<main className="w-full bg-white min-h-screen pb-24 md:pb-8">` *(dilarang membatasi `<main>` dengan `max-w-7xl mx-auto` agar lebar penuh konsisten di Sales, Admin, dan CMO)*.

### B. TopBar Header & Spacing (Seragam: CMO, Admin, Sales, Social Media)
Seluruh modul operasional wajib menggunakan satu komponen AppBar bersama: `OperationalTopBar` (`src/components/layout/OperationalTopBar.tsx`), dibungkus oleh `CmoTopBar`, `Header`, `SalesTopBar`, dan `SmTopBar`:
- **Wrapper `<main>`**: `<main className="w-full bg-[#F8FAFB] min-h-screen pb-24 md:pb-8">`
- **AppBar (`OperationalTopBar`)**: `bg-white border border-gray-200/90 px-4 sm:px-6 py-3 flex justify-between items-center gap-3 m-3 sm:m-4 rounded-xl shadow-2xs select-none`
  - Kiri: Avatar `w-10 h-10` + Nama (`text-sm font-bold`) + Role (`text-xs text-[#007A74] font-medium`)
  - Tengah: `<CmoRoleSwitcher active={activeTab} />` (otomatis tampil untuk akun `C_LEVEL` / CMO)
  - Kanan: Slot opsional (mis. kartu Referral Code di Sales) + tombol `Log Out` (`bg-[#00A896] hover:bg-[#008f80]`)
- **Konten di Bawah Header**: `<div className="px-3 sm:px-6 pt-1 space-y-5">` (seragam di seluruh portal internal).

---

## 4. Standar Pola Halaman Operasional

### A. Halaman Daftar / Manajemen Data (`kyc`, `users`, `contact` / `Pesan Website`, `report`, `sales`)
Seluruh halaman tabel di Admin wajib menggunakan komponen dan token bersama di `src/components/admin/ui/AdminTable.tsx` (`ADMIN_TABLE_CLASSES`, `AdminTableContainer`, `AdminPagination`):
1. **Canvas & Header Judul**: latar halaman `#F8FAFB` (`ADMIN_TABLE_CLASSES.page`), judul `text-xl font-bold text-gray-900 tracking-tight` + deskripsi `text-xs sm:text-sm text-gray-500`.
2. **Filter Bar**: `ADMIN_TABLE_CLASSES.filterBar` (`bg-white border border-gray-200/90 rounded-xl p-3.5 shadow-2xs`) berisi dropdown filter (`ADMIN_TABLE_CLASSES.select`), real-time search debounce 250ms (`ADMIN_TABLE_CLASSES.searchInput` + tombol clear `×`), dan tombol `Refresh` (`ADMIN_TABLE_CLASSES.refreshBtn`).
3. **Tabel Data Skala Besar (100+ baris)**:
   - Kontainer: `AdminTableContainer` (`bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden`) dengan area scroll vertikal (`max-h-[calc(100vh-310px)]`) dan **sticky header** (`sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider`).
   - Baris: `divide-y divide-gray-100`, hover `hover:bg-teal-50/35 transition-colors`, angka menggunakan `tabular-nums`.
   - Tombol Aksi Baris (`Detail`, `Lihat detail`, `Buka Blokir`): tombol putih bersih `ADMIN_TABLE_CLASSES.actionBtn` (`px-2.5 py-1 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 shadow-2xs`).
   - Status: wajib menggunakan format **dot + teks** (lihat Section 1.C), bukan badge pill pastel.
4. **Paginasi (`AdminPagination`)**:
   - Kiri: `ShowEntriesDropdown` (`10`, `25`, `50`, `100` baris) + rentang data (`Menampilkan X–Y dari Z data`).
   - Kanan: tombol `Prev` / `Next`, nomor halaman dengan elipsis (`1 ... 4 [5] 6 ... N`), serta input lompat halaman (`Hal:`) ketika `totalPages > 4`.

### B. Halaman Kanban & Inbox (`admin/supervisor/report`, `admin/*/inbox`)
- **Kolom Kanban 3 Status**:
  1. `Pending` (`columns.unsolved`) — badge merah
  2. `In Progress` (`columns.pending`) — badge oranye
  3. `Solved` (`columns.solved`) — badge hijau
- **Panel Detail Slide-in**: Menggunakan class `.animate-slide-in-right` pada mobile/drawer.
- **Priority Flag Control**: Menggunakan komponen bersama `FlagDotBadge`, `FlagFilterChips`, dan `FlagSelectorPopover` (`src/components/admin/common/PriorityFlagControl.tsx`).

---

## 5. Aturan Wajib Kualitas UI & Aset

1. **Skeletonizer (Dilarang Spinner Polos)**:
   - Setiap state loading halaman, guard, tabel, kartu, maupun chat wajib memakai komponen dari `src/components/ui/Skeleton.tsx` (`DashboardShellSkeleton`, `MetricCardSkeleton`, `KycTableRowSkeleton`, `KanbanCardSkeleton`, `InboxTicketCardSkeleton`, `ChatBubbleSkeleton`, `CmoDivisionSkeleton`, `MerchantHistorySkeleton`).
2. **Aset Logo & Avatar**:
   - Logo aplikasi & favicon: `/assets/logo/toentoen-logo.png` (`src/app/icon.png`).
   - Avatar fallback: `/assets/avatars/starter-photo-profile.jpg` (URL `unsplash.com` / `pravatar.cc` pada avatar user/staf wajib disaring ke starter avatar, disertai `onError` fallback).
3. **Keamanan & RBAC UI**:
   - Role `ADMIN` (staff) wajib beroperasi dalam mode *Read-Only* untuk manajemen akun pengguna aplikasi (`/admin/staff/users`).
   - Pesan terenkripsi (`enc::...`) tidak boleh ditampilkan mentah ke UI.
