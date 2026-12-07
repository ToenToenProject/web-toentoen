"use client";

import React, { useState } from 'react';
import { SalesAuthGuard } from '@/components/sales/SalesAuthGuard';
import { SalesSidebar } from '@/components/sales/SalesSidebar';
import { SalesTopBar } from '@/components/sales/SalesTopBar';
import { SalesDashboardView } from '@/components/sales/SalesDashboardView';
import { SalesAccountView } from '@/components/sales/SalesAccountView';
import { INITIAL_SALES_PROFILE, SalesProfile } from '@/constants/salesData';

export default function SalesStaffPage() {
  const [currentView, setCurrentView] = useState<'dashboard' | 'account'>('dashboard');
  const [profile] = useState<SalesProfile>(INITIAL_SALES_PROFILE);

  return (
    <SalesAuthGuard allowedRoles={['SALES', 'SALES_SPV', 'SUPER_ADMIN', 'C_LEVEL']}>
      {({ onLogout, user }) => {
        const dynamicProfile: SalesProfile = {
          ...profile,
          name: user?.name || profile.name,
          role: user?.role === 'SALES_SPV' ? 'Supervisor Sales' : (user?.role || 'Sales'),
          registeredEmail: user?.email || profile.registeredEmail,
        };

        return (
                    <div className="flex h-[100dvh] w-full bg-[#F9FAFB] font-sans text-gray-800 overflow-hidden">
            {/* Left Minimal Sidebar (Terkunci permanen, tidak bisa ke-scroll) */}
            <SalesSidebar
              currentView={currentView}
              onNavigate={(view) => setCurrentView(view)}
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
                  {currentView === 'dashboard' ? (
                    <SalesDashboardView />
                  ) : (
                    <SalesAccountView
                      profile={dynamicProfile}
                      onBackToDashboard={() => setCurrentView('dashboard')}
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
