"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logoutUser, checkSession } from '@/services/authService';
import { useAuth } from '@/context/AuthContext';
import { isZulhanAccount } from '@/hooks/usePermission';
import { UserSession } from '@/types/auth';
import { DashboardShellSkeleton } from '@/components/ui/Skeleton';

interface SmAuthGuardProps {
  children: (props: { onLogout: () => void; user: UserSession | null }) => React.ReactNode;
}

export const SmAuthGuard: React.FC<SmAuthGuardProps> = ({ children }) => {
  const router = useRouter();
  const { user: contextUser } = useAuth();
  const [currentUser, setCurrentUser] = useState<UserSession | null>(contextUser);
  const [isVerifying, setIsVerifying] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const handleLogout = async () => {
    await logoutUser();
  };

  useEffect(() => {
    let isMounted = true;

    const verifyAccess = async () => {
      let activeUser: UserSession | null = contextUser;

      // Always revalidate session via backend /api/v1/auth/me when contextUser is not yet present
      if (!activeUser) {
        try {
          const sessionUser = await checkSession();
          if (sessionUser) {
            activeUser = {
              id: sessionUser.id,
              workerId: sessionUser.workerId || '',
              email: sessionUser.email,
              name: sessionUser.name || 'Social Media Specialist',
              role: sessionUser.role,
              permissions: sessionUser.permissions || [],
              passwordChangeCount: sessionUser.passwordChangeCount || 0,
              ktpUploaded: sessionUser.ktpUploaded || false,
              phone: sessionUser.phone,
              address: sessionUser.address,
            };
          }
        } catch {
        }
      }

      if (!isMounted) return;

      // Redirect unauthenticated requests to login
      if (!activeUser) {
        setIsAuthorized(false);
        setIsVerifying(false);
        router.replace('/login');
        return;
      }

      // Enforce role requirements for social media team and managerial access
      const roleUpper = (activeUser.role || '').toUpperCase();
      const hasSmAccess =
        isZulhanAccount(activeUser) ||
        roleUpper === 'MARKETING' ||
        roleUpper === 'MARKETING_SPV' ||
        roleUpper === 'CONTENT_CREATOR' ||
        roleUpper === 'SMM' ||
        roleUpper === 'SOCIAL_MEDIA' ||
        roleUpper === 'MARKETING' ||
        roleUpper === 'MARKETING_SPV' ||
        roleUpper === 'CONTENT_CREATOR' ||
        roleUpper.includes('SOCIAL') ||
        roleUpper.includes('MARKETING') ||
        roleUpper === 'C_LEVEL' ||
        roleUpper === 'COO' ||
        roleUpper === 'CEO' ||
        roleUpper.includes('CMO') ||
        roleUpper === 'SUPER_ADMIN' ||
        Boolean(activeUser.permissions?.includes('*'));

      if (!hasSmAccess) {
        setIsAuthorized(false);
        setIsVerifying(false);
        router.replace('/login');
        return;
      }

      setCurrentUser(activeUser);
      setIsAuthorized(true);
      setIsVerifying(false);
    };

    verifyAccess();

    return () => {
      isMounted = false;
    };
  }, [contextUser, router]);

  if (isVerifying) {
    return <DashboardShellSkeleton />;
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children({ onLogout: handleLogout, user: currentUser })}</>;
};
