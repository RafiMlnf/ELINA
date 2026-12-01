'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, BACKEND_URL } from '@/lib/api';

export default function SiswaLoginPage() {
  const router = useRouter();
  const [nisn, setNisn] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ nisn: nisn.trim(), password, portal: 'siswa' }),
      });
      router.replace('/siswa');
    } catch (err: any) {
      setError(err.message || 'NISN atau password salah.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen">
      {/* Left: Form */}
      <div className="flex-1 flex items-center justify-center p-8 md:p-10 bg-white">
        <div className="w-full max-w-[400px]">
          <div className="flex justify-center md:justify-start mb-6">
            <img src="/img/logoELINA.svg" alt="Logo" className="brand-logo h-[150px] w-auto" />
          </div>
          <h1 className="text-[1.8rem] font-extrabold text-[#0f172a] mb-1.5 text-center md:text-left">
            Selamat Datang
          </h1>
          <p className="text-[#64748b] text-[0.9rem] mb-8 text-center md:text-left">
            Masuk ke akun siswa untuk memulai
          </p>

          {error && (
            <div className="p-4 mb-5 text-sm text-red-800 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3">
              <i className="fas fa-exclamation-circle text-base" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} id="loginForm">
            <div className="mb-5">
              <label className="block text-[0.82rem] font-semibold text-[#334155] mb-2 tracking-[0.02em]">
                NISN
              </label>
              <div className="relative">
                <i className="fas fa-id-card absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8] text-[0.9rem]" />
                <input
                  type="text"
                  name="nisn"
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value)}
                  className="w-full pl-[42px] pr-4 h-12 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-[0.9rem] text-[#0f172a] transition-all duration-300 outline-none focus:border-primary focus:bg-white focus:shadow-[0_0_0_3px_rgba(28,57,142,0.1)]"
                  placeholder="Masukkan NISN"
                  required
                  autoFocus
                  id="loginNisn"
                />
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-[0.82rem] font-semibold text-[#334155] mb-2 tracking-[0.02em]">
                Password
              </label>
              <div className="relative">
                <i className="fas fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8] text-[0.9rem]" />
                <input
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-[42px] pr-[44px] h-12 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-[0.9rem] text-[#0f172a] transition-all duration-300 outline-none focus:border-primary focus:bg-white focus:shadow-[0_0_0_3px_rgba(28,57,142,0.1)]"
                  placeholder="Masukkan password"
                  required
                  id="loginPassword"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 bg-transparent border-none text-[#94a3b8] cursor-pointer hover:text-primary transition-colors"
                >
                  <i className={`fas ${showPass ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-[0.95rem] inline-flex items-center justify-center gap-2 transition-all duration-300 shadow-[0_4px_12px_rgba(28,57,142,0.25)] hover:-translate-y-[1px] active:translate-y-0 disabled:opacity-60"
              id="loginBtn"
            >
              <i className="fas fa-sign-in-alt" /> {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          {/* Tombol Login Google */}
          <div className="mt-[15px] text-center">
            <p className="text-[0.85rem] text-[#64748b] mb-3 relative">
              <span className="bg-white px-2.5 relative z-10">Atau masuk dengan</span>
              <span className="absolute left-0 top-1/2 w-full h-[1px] bg-[#e2e8f0] z-0" />
            </p>
            <a
              href={`${BACKEND_URL}/api/auth/google`}
              className="flex items-center justify-center gap-2.5 w-full h-12 rounded-xl border-[1.5px] border-[#e2e8f0] bg-white text-[0.95rem] font-semibold text-[#334155] transition-all duration-200 hover:bg-[#f8fafc] hover:border-[#cbd5e1]"
            >
              <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
              Google Workspace
            </a>
          </div>

          <div className="text-center mt-5 text-[0.85rem] text-[#64748b]">
            Belum punya akun?{' '}
            <Link href="/register" className="text-primary font-semibold hover:underline">
              Daftar di sini
            </Link>
          </div>

          <div className="text-center mt-5 pt-4 border-t border-[#e2e8f0]">
            <Link
              href="/admin/login"
              className="text-[0.8rem] text-[#94a3b8] inline-flex items-center gap-1.5 hover:text-primary transition-colors"
            >
              <i className="fas fa-shield-alt" /> Login sebagai Pembina
            </Link>
          </div>
        </div>
      </div>

      {/* Right: Branding */}
      <div className="hidden md:flex flex-1 bg-primary items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 z-10">
          <div className="absolute rounded-full opacity-[0.12] blur-[60px] w-[300px] h-[300px] bg-white -top-[50px] -right-[50px] animate-float" />
          <div className="absolute rounded-full opacity-[0.12] blur-[60px] w-[250px] h-[250px] bg-[#c4b5fd] -bottom-[40px] -left-[40px] animate-float-reverse" />
          <div className="absolute rounded-full opacity-[0.12] blur-[60px] w-[200px] h-[200px] bg-white top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-float-slow" />
        </div>
        <div className="relative z-20 text-center p-10 text-white flex flex-col items-center">
          <h2 className="text-[2.5rem] font-extrabold text-white mb-3 leading-[1.2]">ELINA</h2>
          <div className="w-[60px] h-1 bg-white/30 mb-6 rounded-[2px]" />
          <p className="text-[1.1rem] text-white/90 leading-[1.6] max-w-[360px] mb-10">
            Sistem informasi monitoring Praktik Kerja Industri SMKN 2 Garut untuk efisiensi dan
            transparansi kegiatan siswa.
          </p>

          <div className="grid grid-cols-3 gap-5 max-w-[400px]">
            <div className="text-center p-4 bg-white/10 rounded-xl backdrop-blur-[5px] transition-transform duration-300 hover:scale-105">
              <i className="fas fa-map-marked-alt text-[1.5rem] text-white mb-2" />
              <div className="text-[0.75rem] text-white/80 font-medium">Presensi Lokasi</div>
            </div>
            <div className="text-center p-4 bg-white/10 rounded-xl backdrop-blur-[5px] transition-transform duration-300 hover:scale-105">
              <i className="fas fa-book-open text-[1.5rem] text-white mb-2" />
              <div className="text-[0.75rem] text-white/80 font-medium">Jurnal Harian</div>
            </div>
            <div className="text-center p-4 bg-white/10 rounded-xl backdrop-blur-[5px] transition-transform duration-300 hover:scale-105">
              <i className="fas fa-chart-line text-[1.5rem] text-white mb-2" />
              <div className="text-[0.75rem] text-white/80 font-medium">Laporan Aktivitas</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
