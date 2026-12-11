import React from 'react';
import { ChatStatus } from '@/constants/api/admin/types';

export const StatusBadge = ({ status }: { status: ChatStatus }) => {
  switch (status) {
    case 'Unsolved':
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700"><span className="w-1.5 h-1.5 bg-rose-500 rounded-full mr-1.5"></span>Pending</span>;
    case 'Process':
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700"><span className="w-1.5 h-1.5 bg-amber-500 rounded-full mr-1.5"></span>In Progress</span>;
    case 'Done':
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700"><span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-1.5"></span>Solved</span>;
    default:
      return null;
  }
};