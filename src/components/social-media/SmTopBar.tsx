"use client";

import React from 'react';
import { SmProfile } from '@/constants/socialMediaData';
import { CmoRoleSwitcher } from '@/components/cmo/CmoRoleSwitcher';

interface SmTopBarProps {
  profile: SmProfile;
  onLogout: () => void;
}

export const SmTopBar: React.FC<SmTopBarProps> = ({ profile, onLogout }) => {
  const cleanAvatar =
    profile.avatar && !profile.avatar.includes('unsplash.com') && !profile.avatar.includes('pravatar.cc')
      ? profile.avatar
      : '/assets/avatars/starter-photo-profile.jpg';

  return (
    <header className="bg-white rounded-xl border border-gray-200/90 px-4 sm:px-5 py-3 flex items-center justify-between mb-5 shadow-2xs select-none gap-2">
      {/* User Info */}
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={cleanAvatar}
          alt={profile.name}
          onError={(e) => {
            e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
          }}
          className="w-10 h-10 shrink-0 rounded-full object-cover border border-gray-200"
        />
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-bold text-gray-900 leading-tight truncate">
            {profile.name}
          </span>
          <span className="text-xs text-gray-500 font-medium leading-tight truncate mt-0.5">
            {profile.role}
          </span>
        </div>
      </div>

      {/* Cross-Navigation untuk CMO */}
      <CmoRoleSwitcher active="social-media" />

      {/* Log Out Button */}
      <button
        type="button"
        onClick={onLogout}
        aria-label="Log Out"
        className="shrink-0 flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-[#00A896] hover:bg-[#008f80] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
      >
        <span className="hidden sm:inline">Log Out</span>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
      </button>
    </header>
  );
};
