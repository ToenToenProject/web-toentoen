"use client";

import React from 'react';
import { SmProfile } from '@/constants/socialMediaData';
import { OperationalTopBar } from '@/components/layout/OperationalTopBar';

interface SmTopBarProps {
  profile: SmProfile;
  onLogout: () => void;
}

export const SmTopBar: React.FC<SmTopBarProps> = ({ profile, onLogout }) => (
  <OperationalTopBar
    name={profile.name}
    role={profile.role}
    avatarUrl={profile.avatar}
    activeTab="social-media"
    onLogout={onLogout}
  />
);
