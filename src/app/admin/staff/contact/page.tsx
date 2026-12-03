"use client";

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { ContactInboxManager } from '@/components/admin/contact/ContactInboxManager';

export default function StaffContactPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN', 'STAFF_ADMIN', 'STAFF', 'ADMIN_SPV', 'SUPERVISOR_ADMIN', 'C_LEVEL']}>
      <ContactInboxManager />
    </RoleGuard>
  );
}
