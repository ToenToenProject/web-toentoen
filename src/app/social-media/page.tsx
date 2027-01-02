"use client";

import React, { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SmAuthGuard } from '@/components/social-media/SmAuthGuard';
import { SmSidebar, SmViewType } from '@/components/social-media/SmSidebar';
import { SmTopBar } from '@/components/social-media/SmTopBar';
import { SmDashboardView } from '@/components/social-media/SmDashboardView';
import { SmCreatePostView } from '@/components/social-media/SmCreatePostView';
import { SmPostView } from '@/components/social-media/SmPostView';
import { SmChatView } from '@/components/social-media/SmChatView';
import { SmCredentialsView } from '@/components/social-media/SmCredentialsView';
import { CmoStaffAccountsView } from '@/components/cmo/CmoStaffAccountsView';
import { usePermission } from '@/hooks/usePermission';
import { SM_PROFILE } from '@/constants/socialMediaData';
import { DashboardShellSkeleton } from '@/components/ui/Skeleton';

const VALID_VIEWS: SmViewType[] = ['dashboard', 'schedule', 'post', 'chat', 'account', 'staff-accounts'];

function SocialMediaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isCLevel } = usePermission();
  const rawView = searchParams.get('view') as SmViewType | null;
  const currentView: SmViewType =
    rawView && VALID_VIEWS.includes(rawView) ? rawView : 'dashboard';

  const handleNavigate = (view: SmViewType) => {
    const nextUrl = view === 'dashboard' ? '/social-media' : `/social-media?view=${view}`;
    router.replace(nextUrl, { scroll: false });
  };

  return (
    <SmAuthGuard>
      {({ onLogout, user }) => {
        const rUpper = String(user?.role || '').toUpperCase();
        const tUpper = String((user as any)?.jobTitle || '').toUpperCase();
        const wUpper = String(user?.workerId || '').toUpperCase();
        const isCLevelUser = isCLevel();
        const isSmmSpv =
          rUpper === 'MARKETING_SPV' ||
          rUpper === 'CONTENT_CREATOR_SPV' ||
          ((rUpper === 'MARKETING' || rUpper === 'CONTENT_CREATOR') &&
            (tUpper.includes('SUPERVISOR') || tUpper.includes('SPV') || wUpper.startsWith('SPV-SMM') || wUpper.startsWith('SPV-MKT')));
        const canManageStaffAccounts = isCLevelUser || isSmmSpv;

        return (
        <div className="flex h-[100dvh] w-full bg-[#F9FAFB] font-sans text-gray-800 overflow-hidden">
          <SmSidebar
            currentView={currentView}
            onNavigate={handleNavigate}
            canManageStaffAccounts={canManageStaffAccounts}
          />

          <div
            className={`flex-1 h-[100dvh] min-w-0 flex flex-col ${
              currentView === 'chat'
                ? 'overflow-hidden'
                : 'overflow-y-auto overflow-x-hidden'
            }`}
          >
            <main
              className={`w-full bg-[#F8FAFB] flex flex-col ${
                currentView === 'chat'
                  ? 'h-full overflow-hidden pb-16 md:pb-0'
                  : 'min-h-screen pb-24 md:pb-8'
              }`}
            >
              <SmTopBar
                profile={{
                  name: user?.name || SM_PROFILE.name,
                  role: (user as any)?.roleLabel || (user as any)?.jobTitle || user?.role || SM_PROFILE.role,
                  avatar: SM_PROFILE.avatar,
                }}
                onLogout={onLogout}
              />

              <div
                className={
                  currentView === 'chat'
                    ? 'px-3 sm:px-6 pt-1 pb-4 flex-1 min-h-0 flex flex-col'
                    : 'px-3 sm:px-6 pt-1 space-y-5'
                }
              >
                {currentView === 'dashboard' && (
                  <SmDashboardView onCreatePost={() => handleNavigate('schedule')} />
                )}

                {currentView === 'schedule' && <SmCreatePostView />}

                {currentView === 'post' && <SmPostView />}

                {currentView === 'chat' && <SmChatView />}

                {currentView === 'account' && (
                  <SmCredentialsView onBack={() => handleNavigate('dashboard')} />
                )}

                {currentView === 'staff-accounts' && canManageStaffAccounts && (
                  <CmoStaffAccountsView
                    mode={isCLevelUser ? 'c_level' : 'supervisor'}
                    supervisorDivision="MARKETING"
                  />
                )}
              </div>
            </main>
          </div>
        </div>
        );
      }}
    </SmAuthGuard>
  );
}

export default function SocialMediaPage() {
  return (
    <Suspense fallback={<DashboardShellSkeleton />}>
      <SocialMediaContent />
    </Suspense>
  );
}
