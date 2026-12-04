"use client";

import React from 'react';
import { OperationalTopBar } from '@/components/layout/OperationalTopBar';

interface HeaderProps {
  onLogout: () => void;
  userName: string;
  userRole: string;
  avatarUrl: string;
}

export const Header: React.FC<HeaderProps> = ({ onLogout, userName, userRole, avatarUrl }) => (
  <OperationalTopBar
    name={userName}
    role={userRole}
    avatarUrl={avatarUrl}
    activeTab="admin"
    onLogout={onLogout}
  />
);
