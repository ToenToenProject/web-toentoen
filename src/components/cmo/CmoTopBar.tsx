"use client";

import React from 'react';
import { CmoProfile } from '@/constants/cmoData';
import { CmoRoleSwitcher } from './CmoRoleSwitcher';

interface CmoTopBarProps {
  profile: CmoProfile;
  onLogout: () => void;
}

export const CmoTopBar: React.FC<CmoTopBarProps> = ({ profile, onLogout }) => {
  const cleanAvatar = (profile.avatar && !profile.avatar.includes('unsplash.com') && !profile.avatar.includes('pravatar.cc'))
    ? profile.avatar
    : "/assets/avatars/starter-photo-profile.jpg";

  return (
    <header className="bg-white border border-gray-300 px-3 sm:px-6 py-3 flex justify-between items-center gap-3 m-3 sm:m-4 rounded-xl shadow-sm select-none">
      {/* User Info */}
      <div className="flex items-center space-x-3 min-w-0">
        <div className="w-10 h-10 shrink-0 rounded-full bg-gray-200 overflow-hidden border border-gray-200">
          <img
            src={cleanAvatar}
            alt={profile.name}
            onError={(e) => { e.currentTarget.src = "/assets/avatars/starter-photo-profile.jpg"; }}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-gray-900 leading-none truncate">
            {profile.name}
          </h2>
          <span className="text-xs text-gray-500 block mt-1 truncate">
            {profile.role}
          </span>
        </div>
      </div>

      {/* Cross-Navigation: Akses Cepat Admin, Sales & Social Media untuk CMO */}
      <CmoRoleSwitcher active="cmo" />

      {/* Log Out Button */}
      <button
        type="button"
        onClick={onLogout}
        aria-label="Log Out"
        title="Keluar dari akun"
        className="shrink-0 bg-teal-500 hover:bg-teal-600 text-white px-3 sm:px-4 py-2 rounded-lg text-sm font-medium flex items-center space-x-2 transition-colors cursor-pointer"
      >
        <span className="hidden sm:inline">Log Out</span>
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
      </button>
    </header>
  );
};
