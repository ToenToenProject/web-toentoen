"use client";

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { BannedManager } from '@/components/admin/bans/BannedManager';

export default function StaffBannedPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN', 'ADMIN_SPV', 'C_LEVEL']}>
      <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto w-full">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Ban List (Accounts &amp; Merchants)</h1>
          <p className="text-xs text-gray-500 mt-1">
            Monitor banned accounts and merchants and submit unban requests to C-Level within the 30-day waiting period.
          </p>
        </div>
        <BannedManager />
      </div>
    </RoleGuard>
  );
}
