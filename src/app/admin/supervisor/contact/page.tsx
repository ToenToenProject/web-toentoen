"use client";

import React from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { ContactInboxManager } from '@/components/admin/contact/ContactInboxManager';

export default function SupervisorContactPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN_SPV', 'SUPERVISOR_ADMIN', 'MANAGERIAL', 'C_LEVEL', 'CMO']}>
      <ContactInboxManager />
    </RoleGuard>
  );
}
