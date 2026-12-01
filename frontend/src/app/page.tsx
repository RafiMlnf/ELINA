'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, UserSession } from '@/lib/api';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    apiFetch<{ user: UserSession }>('/auth/me')
      .then((res) => {
        if (res.user.role === 'siswa') router.replace('/siswa');
        else router.replace('/admin');
      })
      .catch(() => router.replace('/login'));
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
      <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
