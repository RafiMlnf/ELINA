'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { apiFetch, getFotoUrl } from '@/lib/api';

export default function SiswaProfilPage() {
  const [profil, setProfil] = useState<any>(null);
  const [form, setForm] = useState({
    nama_lengkap: '',
    email: '',
    no_hp: '',
    alamat_kost: '',
    alamat_rumah: '',
  });
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);

  const loadData = async () => {
    const res = await apiFetch('/siswa/profil');
    setProfil(res.data);
    setForm({
      nama_lengkap: res.data.nama_lengkap || '',
      email: res.data.email || '',
      no_hp: res.data.no_hp || '',
      alamat_kost: res.data.alamat_kost || '',
      alamat_rumah: res.data.alamat_rumah || '',
    });
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (fotoFile) fd.append('foto', fotoFile);
    try {
      const res = await apiFetch('/siswa/profil', { method: 'PUT', body: fd });
      setMsg({ type: 'success', text: res.message });
      setFotoFile(null);
      loadData();
    } catch (err: any) {
      setMsg({ type: 'danger', text: err.message });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiFetch('/siswa/profil/password', {
        method: 'PUT',
        body: JSON.stringify(pwForm),
      });
      setMsg({ type: 'success', text: res.message });
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err: any) {
      setMsg({ type: 'danger', text: err.message });
    }
  };

  const fotoUrl = getFotoUrl(profil?.foto, 'profil');

  return (
    <AppShell title="Profil" allowedRoles={['siswa']}>
      {() => (
        <div>
          {msg && <div className={`alert alert-${msg.type}`} style={{ marginBottom: '16px' }}><span>{msg.text}</span></div>}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="card" style={{ textAlign: 'center' }}>
                {fotoUrl ? (
                  <img src={fotoUrl} alt="Avatar" style={{ width: '96px', height: '96px', borderRadius: '50%', objectFit: 'cover', margin: '0 auto 12px', border: '3px solid var(--primary)' }} />
                ) : (
                  <div style={{ width: '96px', height: '96px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', fontSize: '2rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                    {(profil?.nama_lengkap || 'S').charAt(0).toUpperCase()}
                  </div>
                )}
                <h3 style={{ fontWeight: 800, color: 'var(--text-heading)' }}>{profil?.nama_lengkap}</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '4px 0' }}>
                  NISN: {profil?.nisn} • {profil?.kelas}
                </p>
                <p style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)', marginBottom: '12px' }}>
                  {profil?.nama_perusahaan || 'Belum ditempatkan'}
                </p>
                <Link href="/siswa/kartu-pkl" className="btn btn-outline btn-sm">
                  <i className="fas fa-id-card" /> Lihat Kartu PKL
                </Link>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 className="card-title"><i className="fas fa-key" style={{ marginRight: '8px', color: 'var(--primary)' }} />Ubah Password</h3>
                </div>
                <form onSubmit={handleChangePassword}>
                  <div className="form-group">
                    <label>Password Saat Ini</label>
                    <input type="password" required className="form-control" value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Password Baru</label>
                    <input type="password" required minLength={6} className="form-control" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Konfirmasi Password</label>
                    <input type="password" required minLength={6} className="form-control" value={pwForm.confirm_password} onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })} />
                  </div>
                  <button type="submit" className="btn btn-primary w-full">Perbarui Password</button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-2 card">
              <div className="card-header">
                <h3 className="card-title"><i className="fas fa-user-edit" style={{ marginRight: '8px', color: 'var(--primary)' }} />Edit Profil</h3>
              </div>
              <form onSubmit={handleSaveProfile}>
                <div className="form-group">
                  <label>Foto Profil</label>
                  <input type="file" accept="image/*" className="form-control" onChange={(e) => setFotoFile(e.target.files?.[0] || null)} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="form-group">
                    <label>Nama Lengkap *</label>
                    <input required className="form-control" value={form.nama_lengkap} onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Email</label>
                    <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label>No. HP / WhatsApp</label>
                  <input className="form-control" value={form.no_hp} onChange={(e) => setForm({ ...form, no_hp: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Alamat Kost / Tempat Tinggal Selama PKL *</label>
                  <textarea required rows={3} className="form-control" value={form.alamat_kost} onChange={(e) => setForm({ ...form, alamat_kost: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Alamat Rumah</label>
                  <textarea rows={2} className="form-control" value={form.alamat_rumah} onChange={(e) => setForm({ ...form, alamat_rumah: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary">
                  <i className="fas fa-save" /> Simpan Perubahan
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
