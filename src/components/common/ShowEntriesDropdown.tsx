"use client";

import React from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';

interface ShowEntriesDropdownProps {
  value: number;
  onChange: (value: number) => void;
  options?: number[];
  className?: string;
}

export const ShowEntriesDropdown: React.FC<ShowEntriesDropdownProps> = ({
  value,
  onChange,
  options = [10, 20, 50, 70, 100],
  className = '',
}) => {
  return (
    <div className={`flex items-center space-x-1.5 text-xs text-gray-600 font-medium ${className}`}>
      <span>Tampilkan</span>
      <CustomSelect
        size="xs"
        className="w-[70px]"
        triggerClassName="font-bold text-gray-800"
        menuClassName="min-w-[84px]"
        ariaLabel="Jumlah data per halaman"
        value={String(value)}
        onChange={(val) => onChange(Number(val))}
        options={options.map((opt) => ({
          value: String(opt),
          label: String(opt),
        }))}
      />
      <span>data</span>
    </div>
  );
};
