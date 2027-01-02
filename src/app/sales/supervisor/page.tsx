"use client";

import React, { useState } from 'react';
import { SalesAuthGuard } from '@/components/sales/SalesAuthGuard';
import { SalesSidebar } from '@/components/sales/SalesSidebar';
import { SalesTopBar } from '@/components/sales/SalesTopBar';
import { SupervisorDashboardView } from '@/components/sales/SupervisorDashboardView';
import { SupervisorAccountView } from '@/components/sales/SupervisorAccountView';
import { SupervisorStaffDetailView } from '@/components/sales/SupervisorStaffDetailView';
import { CmoStaffAccountsView } from '@/components/cmo/CmoStaffAccountsView';
import { usePermission } from '@/hooks/usePermission';
import {
  SUPERVISOR_PROFILE,
  SUPERVISOR_TEAM_MEMBERS,
  SupervisorSalesMember,
} from '@/constants/salesSupervisorData';
import { SalesProfile } from '@/constants/salesData';

export default function SalesSupervisorPage() {
  const { isCLevel } = usePermission();
  const [currentView, setCurrentView] = useState<'dashboard' | 'account' | 'staff-detail' | 'staff-accounts'>('dashboard');
  const [selectedStaff, setSelectedStaff] = useState<SupervisorSalesMember>(SUPERVISOR_TEAM_MEMBERS[1]); 

  const handleSelectStaff = (staff: SupervisorSalesMember) => {
    setSelectedStaff(staff);
    setCurrentView('staff-detail');
  };

  return (
    <SalesAuthGuard allowedRoles={['SALES_SPV', 'SUPER_ADMIN', 'C_LEVEL']}>
      {({ onLogout, user }) => {
        const userAvatar = (user as any)?.avatar || (user as any)?.avatarUrl || SUPERVISOR_PROFILE.avatar;
        const cleanAvatar = (userAvatar && !userAvatar.includes('unsplash.com') && !userAvatar.includes('pravatar.cc'))
          ? userAvatar
          : "/assets/avatars/starter-photo-profile.jpg";

        const dynamicProfile: SalesProfile = {
          ...SUPERVISOR_PROFILE,
          name: user?.name || SUPERVISOR_PROFILE.name,
          role: (user as any)?.roleLabel || (user as any)?.jobTitle || user?.role || 'Sales Supervisor',
          avatar: cleanAvatar,
          registeredEmail: user?.email || SUPERVISOR_PROFILE.registeredEmail,
        };

        return (
                    <div className="flex h-[100dvh] w-full bg-[#F9FAFB] font-sans text-gray-800 overflow-hidden">
            {/* Left Minimal Sidebar (Terkunci permanen, tidak bisa ke-scroll) */}
            <SalesSidebar
              currentView={currentView === 'staff-detail' ? 'dashboard' : currentView}
              onNavigate={(view) => setCurrentView(view)}
              onOpenStaffAccounts={() => setCurrentView('staff-accounts')}
            />

            {/* Main Scrollable Area */}
            <div className="flex-1 h-[100dvh] overflow-y-auto overflow-x-hidden min-w-0">
              <main className="w-full bg-[#F8FAFB] min-h-screen pb-24 md:pb-8">
                {/* Top Bar with user pill & logout */}
                <SalesTopBar
                  profile={dynamicProfile}
                  referralCode={(user as any)?.referralCode}
                  onOpenAccount={() => setCurrentView('account')}
                  onLogout={onLogout}
                />

                <div className="px-3 sm:px-6 pt-1 space-y-5">
                  {/* View Switcher */}
                  {currentView === 'dashboard' && (
                    <SupervisorDashboardView onSelectStaff={handleSelectStaff} />
                  )}

                  {currentView === 'account' && (
                    <SupervisorAccountView
                      onBackToDashboard={() => setCurrentView('dashboard')}
                    />
                  )}

                  {currentView === 'staff-detail' && (
                    <SupervisorStaffDetailView
                      staff={selectedStaff}
                      onBack={() => setCurrentView('dashboard')}
                    />
                  )}

                  {currentView === 'staff-accounts' && (
                    <CmoStaffAccountsView
                      mode={isCLevel() ? 'c_level' : 'supervisor'}
                      supervisorDivision="SALES"
                    />
                  )}
                </div>
              </main>
            </div>
          </div>
        );
      }}
    </SalesAuthGuard>
  );
}
