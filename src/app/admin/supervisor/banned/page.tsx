"use client";

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { BannedManager } from '@/components/admin/bans/BannedManager';

export default function SupervisorBannedPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'C_LEVEL']}>
      <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto w-full">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Ban List (Accounts &amp; Merchants)</h1>
          <p className="text-xs text-gray-500 mt-1">
            Manage banned accounts and merchants within the 30-day waiting period before automatic deletion.
          </p>
        </div>
        <BannedManager />
      </div>
    </RoleGuard>
  );
}
