"use client";

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { BannedManager } from '@/components/admin/bans/BannedManager';

export default function StaffBannedPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN', 'ADMIN_SPV', 'C_LEVEL']}>
      <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto w-full">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Daftar Ban (Akun &amp; Merchant)</h1>
          <p className="text-xs text-gray-500 mt-1">
            Pantau akun dan merchant yang di-ban serta ajukan permohonan pencabutan status ban ke C-Level dalam masa tunggu 30 hari.
          </p>
        </div>
        <BannedManager />
      </div>
    </RoleGuard>
  );
}
