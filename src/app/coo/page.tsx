"use client";

import React, { useState } from 'react';
import { CmoAuthGuard } from '@/components/cmo/CmoAuthGuard';
import { CmoSidebar } from '@/components/cmo/CmoSidebar';
import { CmoTopBar } from '@/components/cmo/CmoTopBar';
import { CmoAdminTabView } from '@/components/cmo/CmoAdminTabView';
import { CmoSocialMediaTabView } from '@/components/cmo/CmoSocialMediaTabView';
import { CmoPostView } from '@/components/cmo/CmoPostView';
import { CmoStaffAccountsView } from '@/components/cmo/CmoStaffAccountsView';
import { CmoProfile, INITIAL_CMO_PROFILE } from '@/constants/cmoData';
import { isZulhanAccount } from '@/hooks/usePermission';

export default function CooPage() {
  const [currentView, setCurrentView] = useState<'dashboard' | 'post' | 'staff-accounts'>('dashboard');
  const [dashboardTab, setDashboardTab] = useState<'admin' | 'social-media'>('admin');

  return (
    <CmoAuthGuard>
      {({ onLogout, user }) => {
        const userWithAvatar = user as (typeof user & {
          avatar?: string;
          avatarUrl?: string;
          avatar_url?: string;
        }) | null;
        const rawAvatar =
          userWithAvatar?.avatar ||
          userWithAvatar?.avatarUrl ||
          userWithAvatar?.avatar_url ||
          INITIAL_CMO_PROFILE.avatar;

        const cleanAvatar =
          rawAvatar && !rawAvatar.includes('unsplash.com') && !rawAvatar.includes('pravatar.cc')
            ? rawAvatar
            : '/assets/avatars/starter-photo-profile.jpg';

        const dynamicProfile: CmoProfile = {
          name: user?.name || INITIAL_CMO_PROFILE.name,
          role: (user as any)?.roleLabel || (user as any)?.jobTitle || user?.role || 'COO',
          avatar: cleanAvatar,
        };

        const roleUpper = String(user?.role || '').toUpperCase();
        const titleUpper = String((user as any)?.jobTitle || '').toUpperCase();
        const widUpper = String(user?.workerId || '').toUpperCase();
        const isCmoUser =
          roleUpper === 'CMO' || titleUpper.includes('MARKETING') || widUpper.startsWith('CMO');
        const canManageStaffAccounts =
          isZulhanAccount(user) ||
          isCmoUser ||
          roleUpper === 'CEO' ||
          titleUpper.includes('CHIEF EXECUTIVE') ||
          roleUpper === 'TECHNOLOGY_TEAM_LEADER' ||
          titleUpper === 'TECHNOLOGY TEAM LEADER' ||
          (roleUpper === 'C_LEVEL' && !titleUpper.includes('OPERATING') && !widUpper.startsWith('COO'));

        return (
          <div className="flex h-[100dvh] w-full bg-[#F9FAFB] font-sans text-gray-800 overflow-hidden">
            {/* Left Minimal Sidebar */}
            <CmoSidebar
              currentView={currentView}
              onNavigate={(view) => setCurrentView(view)}
              canManageStaffAccounts={canManageStaffAccounts}
            />

            {/* Main Scrollable Area */}
            <div className="flex-1 h-[100dvh] overflow-y-auto overflow-x-hidden min-w-0">
              <main className="w-full bg-[#F8FAFB] min-h-screen pb-24 md:pb-8">
                {/* Header Box with User Profile & Log Out */}
                <CmoTopBar
                  profile={dynamicProfile}
                  onLogout={onLogout}
                />

                <div className="px-3 sm:px-6 pt-1 space-y-5">
                  {/* View: Dashboard */}
                  {currentView === 'dashboard' && (
                    <div className="space-y-4">
                      {/* Title & Tabs */}
                      <div>
                        <h1 className="text-xl font-bold text-gray-900 mb-3">
                          {isCmoUser
                            ? 'Dashboard Chief Marketing Officer (CMO)'
                            : 'Dashboard Chief Operating Officer (COO)'}
                        </h1>

                        {/* Admin / Social Media Tabs */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDashboardTab('admin')}
                            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              dashboardTab === 'admin'
                                ? 'bg-[#00A896] text-white shadow-xs'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            Performance Overview
                          </button>
                          <button
                            type="button"
                            onClick={() => setDashboardTab('social-media')}
                            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              dashboardTab === 'social-media'
                                ? 'bg-[#00A896] text-white shadow-xs'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            Social Media
                          </button>
                        </div>
                      </div>

                      {/* Tab Views */}
                      {dashboardTab === 'admin' ? (
                        <CmoAdminTabView />
                      ) : (
                        <CmoSocialMediaTabView />
                      )}
                    </div>
                  )}

                  {/* View: Post */}
                  {currentView === 'post' && <CmoPostView />}

                  {/* View: Staff Accounts (CMO / CEO / Tech Lead only) */}
                  {currentView === 'staff-accounts' && canManageStaffAccounts && (
                    <CmoStaffAccountsView />
                  )}
                </div>
              </main>
            </div>
          </div>
        );
      }}
    </CmoAuthGuard>
  );
}
