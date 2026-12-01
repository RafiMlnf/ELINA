'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    nisn: '',
    kelas: 'XII ELIN 1',
    nama_lengkap: '',
    email: '',
    no_hp: '',
    password: '',
    confirm_password: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (form.password !== form.confirm_password) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSuccess(res.message || 'Registrasi berhasil!');
      setTimeout(() => router.push('/login'), 1500);
    } catch (err: any) {
      setError(err.message || 'Gagal registrasi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen">
      {/* Left: Form */}
      <div className="flex-1 flex items-center justify-center p-8 md:p-10 bg-white overflow-y-auto">
        <div className="w-full max-w-[440px]">
          <div className="mb-4">
            <img src="/img/logoELINA.svg" alt="Logo" className="brand-logo h-[100px] w-auto" />
          </div>
          <h1 className="text-[1.8rem] font-extrabold text-[#0f172a] mb-1.5">Registrasi Siswa</h1>
          <p className="text-[#64748b] text-[0.9rem] mb-7">Daftar akun baru untuk akses sistem</p>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: '20px', borderRadius: '12px' }}>
              <span><i className="fas fa-exclamation-circle" /> {error}</span>
            </div>
          )}
          {success && (
            <div className="alert alert-success" style={{ marginBottom: '20px', borderRadius: '12px' }}>
              <span><i className="fas fa-check-circle" /> {success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.82rem] font-semibold text-[#334155] mb-1.5">NISN *</label>
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={form.nisn}
                  onChange={(e) => setForm({ ...form, nisn: e.target.value.replace(/[^0-9]/g, '') })}
                  placeholder="10 digit NISN"
                  className="w-full px-3.5 h-11 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[0.82rem] font-semibold text-[#334155] mb-1.5">Kelas *</label>
                <select
                  value={form.kelas}
                  onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                  className="w-full px-3.5 h-11 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-sm outline-none focus:border-primary focus:bg-white"
                >
                  <option value="XII ELIN 1">XII ELIN 1</option>
                  <option value="XII ELIN 2">XII ELIN 2</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[0.82rem] font-semibold text-[#334155] mb-1.5">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={form.nama_lengkap}
                onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
                placeholder="Nama lengkap siswa"
                className="w-full px-3.5 h-11 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-sm outline-none focus:border-primary focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.82rem] font-semibold text-[#334155] mb-1.5">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="email@contoh.com"
                  className="w-full px-3.5 h-11 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[0.82rem] font-semibold text-[#334155] mb-1.5">No. HP / WA</label>
                <input
                  type="text"
                  value={form.no_hp}
                  onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full px-3.5 h-11 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.82rem] font-semibold text-[#334155] mb-1.5">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 6 karakter"
                  className="w-full px-3.5 h-11 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[0.82rem] font-semibold text-[#334155] mb-1.5">Konfirmasi *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.confirm_password}
                  onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                  placeholder="Ulangi password"
                  className="w-full px-3.5 h-11 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-sm outline-none focus:border-primary focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-[0.95rem] inline-flex items-center justify-center gap-2 transition-all shadow-[0_4px_12px_rgba(28,57,142,0.25)] disabled:opacity-60"
            >
              <i className="fas fa-user-plus" /> {loading ? 'Mendaftar...' : 'Daftar Akun'}
            </button>

            <div className="text-center pt-2 text-[0.85rem] text-[#64748b]">
              Sudah punya akun?{' '}
              <Link href="/login" className="text-primary font-semibold hover:underline">
                Masuk di sini
              </Link>
            </div>
          </form>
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
        </div>
      </div>
    </div>
  );
}
