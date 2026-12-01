'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { apiFetch, getFotoUrl, UserSession } from '@/lib/api';

interface AppShellProps {
  title: string;
  allowedRoles: Array<'admin' | 'pembimbing' | 'siswa'>;
  children: (user: UserSession) => React.ReactNode;
}

export function AppShell({ title, allowedRoles, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [clock, setClock] = useState('');
  const [todayStr, setTodayStr] = useState('');
  const [notifCounts, setNotifCounts] = useState({ pengajuan: 0, jurnal: 0, jam_kerja: 0 });

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const isDark = saved === 'dark';
    setDarkMode(isDark);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
      setTodayStr(
        now.toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      );
    };
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch<{ success: boolean; user: UserSession }>('/auth/me');
        if (!active) return;
        if (!allowedRoles.includes(res.user.role)) {
          router.replace(res.user.role === 'siswa' ? '/siswa' : '/admin');
          return;
        }
        setUser(res.user);
        if (res.user.role === 'siswa') {
          const n = await apiFetch<{ counts: any }>('/notifikasi').catch(() => null);
          if (n?.counts && active) setNotifCounts(n.counts);
        }
      } catch {
        if (!active) return;
        router.replace(pathname.startsWith('/admin') ? '/admin/login' : '/login');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [pathname]);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', next);
  };

  const handleLogout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace(user?.role === 'siswa' ? '/login' : '/admin/login');
  };

  if (loading || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-body)' }}>
        <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
          <i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: 'var(--primary)', marginBottom: '12px' }} />
          <div style={{ fontSize: '0.9rem' }}>Memuat ELINA...</div>
        </div>
      </div>
    );
  }

  const adminMenu = [
    { icon: 'fas fa-th-large', label: 'Dashboard', href: '/admin' },
    { icon: 'fas fa-user-graduate', label: 'Data Siswa', href: '/admin/siswa' },
    { icon: 'fas fa-file-signature', label: 'Pengajuan PKL', href: '/admin/pengajuan' },
    { icon: 'fas fa-building', label: 'Penempatan', href: '/admin/penempatan' },
    { icon: 'fas fa-clock', label: 'Validasi Jam', href: '/admin/jam-kerja' },
    { icon: 'fas fa-clipboard-check', label: 'Presensi', href: '/admin/presensi' },
    { icon: 'fas fa-book', label: 'Jurnal PKL', href: '/admin/jurnal' },
    ...(user.role === 'admin'
      ? [{ icon: 'fas fa-chalkboard-teacher', label: 'Kelola Guru', href: '/admin/kelola-guru' }]
      : []),
  ];

  const siswaMenu = [
    { icon: 'fas fa-th-large', label: 'Dashboard', href: '/siswa', badge: 0 },
    { icon: 'fas fa-file-signature', label: 'Pengajuan PKL', href: '/siswa/pengajuan', badge: notifCounts.pengajuan },
    { icon: 'fas fa-clock', label: 'Jam Kerja', href: '/siswa/jam-kerja', badge: notifCounts.jam_kerja },
    { icon: 'fas fa-map-marker-alt', label: 'Presensi', href: '/siswa/presensi', badge: 0 },
    { icon: 'fas fa-book-open', label: 'Jurnal PKL', href: '/siswa/jurnal', badge: notifCounts.jurnal },
    { icon: 'fas fa-user-circle', label: 'Profil', href: '/siswa/profil', badge: 0 },
  ];

  const menu = user.role === 'siswa' ? siswaMenu : adminMenu;
  const fotoUrl = getFotoUrl(user.foto, 'profil');
  const roleLabel = user.role === 'admin' ? 'Admin' : user.role === 'pembimbing' ? 'Guru' : 'Siswa';

  return (
    <div className="app-layout">
      {/* Sidebar Overlay (mobile) */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        id="sidebarOverlay"
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} id="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <Link href={user.role === 'siswa' ? '/siswa' : '/admin'}>
              <img
                src="/img/logoELINA.svg"
                alt="Logo"
                className="brand-logo"
                style={{ width: '220px', height: 'auto' }}
              />
            </Link>
          </div>
          <button
            className="sidebar-close"
            id="sidebarClose"
            onClick={() => setSidebarOpen(false)}
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <nav className="sidebar-nav">
          <ul className="nav-list">
            {menu.map((item: any) => {
              const isActive = pathname === item.href;
              return (
                <li className="nav-item" key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`nav-link ${isActive ? 'active' : ''}`}
                    style={{ position: 'relative' }}
                  >
                    <i className={item.icon} />
                    <span>{item.label}</span>
                    {item.badge > 0 && <span className="notif-dot">{item.badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar" style={{ overflow: 'hidden' }}>
              {fotoUrl ? (
                <img
                  src={fotoUrl}
                  alt="Foto"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <span style={{ fontWeight: 700, fontSize: '1rem', color: 'white' }}>
                  {(user.nama_lengkap || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="user-details">
              <span className="user-name">{user.nama_lengkap}</span>
              <span className="user-role">{roleLabel}</span>
            </div>
            <button
              onClick={handleLogout}
              title="Logout"
              className="topbar-btn danger"
              style={{ marginLeft: 'auto', width: '32px', height: '32px' }}
            >
              <i className="fas fa-sign-out-alt" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="hamburger"
              id="hamburgerBtn"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <i className="fas fa-bars" />
            </button>
            <h1 className="page-title">{title}</h1>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">
              <i className="far fa-calendar-alt" />
              <span id="liveDate">{todayStr}</span>
            </span>
            <span className="topbar-time hide-on-mobile" id="liveClock">
              {clock}
            </span>

            <button className="topbar-btn" onClick={toggleDarkMode} title="Ganti Tema">
              <i className={`fas ${darkMode ? 'fa-sun' : 'fa-moon'}`} id="darkModeIcon" />
            </button>

            <button
              onClick={handleLogout}
              className="topbar-btn danger hide-on-mobile"
              title="Logout"
            >
              <i className="fas fa-sign-out-alt" />
            </button>
          </div>
        </header>

        <div className="page-content">{children(user)}</div>
      </div>
    </div>
  );
}
