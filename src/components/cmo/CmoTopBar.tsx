"use client";

import React from 'react';
import { CmoProfile } from '@/constants/cmoData';
import { OperationalTopBar } from '@/components/layout/OperationalTopBar';

interface CmoTopBarProps {
  profile: CmoProfile;
  onLogout: () => void;
}

export const CmoTopBar: React.FC<CmoTopBarProps> = ({ profile, onLogout }) => (
  <OperationalTopBar
    name={profile.name}
    role={profile.role}
    avatarUrl={profile.avatar}
    activeTab="cmo"
    onLogout={onLogout}
  />
);
