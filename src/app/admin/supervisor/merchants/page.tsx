"use client";

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { MerchantsManager } from '@/components/admin/merchants/MerchantsManager';

export default function SupervisorMerchantsPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'C_LEVEL']}>
      <div className="p-4 sm:p-6 space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Manajemen Merchant Terdaftar</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Daftar toko dan merchant yang terdaftar di aplikasi ToenToen beserta status moderasinya.
          </p>
        </div>
        <MerchantsManager readOnly={false} />
      </div>
    </RoleGuard>
  );
}
