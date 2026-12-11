"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LegacyTrashRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/admin/supervisor/banned');
  }, [router]);

  return (
    <div className="p-6 text-xs text-gray-500">
      Mengalihkan ke halaman Daftar Ban...
    </div>
  );
}
