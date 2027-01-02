"use client";

import React, { useState, useEffect } from 'react';
import { SalesProfile } from '@/constants/salesData';
import { Check, Copy } from 'lucide-react';
import { OperationalTopBar } from '@/components/layout/OperationalTopBar';
import { salesService } from '@/services/salesService';

interface SalesTopBarProps {
  profile: SalesProfile;
  onOpenAccount: () => void;
  onLogout: () => void;
  referralCode?: string;
}

export const SalesTopBar: React.FC<SalesTopBarProps> = ({
  profile,
  onOpenAccount,
  onLogout,
  referralCode,
}) => {
  const [copied, setCopied] = useState(false);
  const [liveReferral, setLiveReferral] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    salesService.getMyReferral().then((code) => {
      if (active && code) setLiveReferral(code);
    });
    const onRotated = (e: Event) => {
      const nextCode = (e as CustomEvent<string>).detail;
      if (active && nextCode) setLiveReferral(nextCode);
    };
    window.addEventListener('sales:referral-rotated', onRotated);
    return () => {
      active = false;
      window.removeEventListener('sales:referral-rotated', onRotated);
    };
  }, []);

  const activeReferral = liveReferral || referralCode || (profile.referralCode !== 'A12345' ? profile.referralCode : '') || '-';

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(activeReferral);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const referralCard = (
    <div className="h-9 shrink-0 flex items-center gap-2 bg-teal-50/70 border border-teal-200 rounded-lg px-2.5 shadow-2xs">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold hidden 2xl:inline shrink-0">
          Referral:
        </span>
        <span
          title={activeReferral}
          className="text-xs font-mono font-bold text-teal-800 tracking-wide max-w-[110px] truncate"
        >
          {activeReferral}
        </span>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-teal-300 text-teal-700 hover:bg-teal-100 transition-colors shadow-2xs inline-flex items-center gap-1 cursor-pointer"
        title="Copy Referral Code"
      >
        {copied ? (
          <>
            <Check className="w-3 h-3 text-emerald-600" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="w-3 h-3 text-teal-600" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <OperationalTopBar
      name={profile.name}
      role={profile.role}
      avatarUrl={profile.avatar}
      activeTab="sales"
      onLogout={onLogout}
      onProfileClick={onOpenAccount}
      profileTitle="Open Account Settings"
      rightSlot={referralCard}
    />
  );
};
