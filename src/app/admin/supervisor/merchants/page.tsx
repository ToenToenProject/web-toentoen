"use client";

import React, { Suspense } from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { MerchantsManager } from '@/components/admin/merchants/MerchantsManager';

export default function SupervisorMerchantsPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'C_LEVEL']}>
      <div className="p-4 sm:p-6 space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Registered Merchant Management</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            List of stores and merchants registered in the ToenToen app along with their moderation status.
          </p>
        </div>
        <Suspense fallback={<div className="p-6 text-xs text-gray-400">Loading merchants...</div>}>
          <MerchantsManager readOnly={false} />
        </Suspense>
      </div>
    </RoleGuard>
  );
}
