"use client";

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { TrashManager } from '@/components/admin/trash/TrashManager';

export default function SupervisorTrashPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'C_LEVEL']}>
      <div className="p-4 sm:p-6 space-y-5">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Trash / Tempat Sampah (30 Hari)</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Data yang dihapus disimpan sementara selama 30 hari sebelum dihapus permanen. Pilih item untuk memulihkan.
          </p>
        </div>
        <TrashManager />
      </div>
    </RoleGuard>
  );
}
