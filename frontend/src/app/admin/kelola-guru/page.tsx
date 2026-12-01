'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AdminKelolaGuruPage() {
  const [list, setList] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ id: null as number | null, username: '', nama_lengkap: '', email: '', password: '' });
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    const res = await apiFetch('/admin/guru');
    setList(res.data || []);
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (form.id) {
        await apiFetch(`/admin/guru/${form.id}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await apiFetch('/admin/guru', { method: 'POST', body: JSON.stringify(form) });
      }
      setShowModal(false);
      setForm({ id: null, username: '', nama_lengkap: '', email: '', password: '' });
      loadData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleToggle = async (id: number) => {
    await apiFetch(`/admin/guru/${id}/toggle`, { method: 'PATCH' });
    loadData();
  };

  const handleDelete = async (g: any) => {
    if (!confirm(`Hapus akun pembimbing ${g.nama_lengkap}?`)) return;
    try {
      await apiFetch(`/admin/guru/${g.id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <AppShell title="Kelola Guru" allowedRoles={['admin']}>
      {() => (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fas fa-chalkboard-teacher" style={{ marginRight: '8px', color: 'var(--primary)' }} />
              Daftar Guru Pembimbing ({list.length})
            </h3>
            <button
              onClick={() => {
                setMsg('');
                setForm({ id: null, username: '', nama_lengkap: '', email: '', password: '' });
                setShowModal(true);
              }}
              className="btn btn-primary btn-sm"
            >
              <i className="fas fa-plus" /> Tambah Guru
            </button>
          </div>

          {msg && <div className="alert alert-danger" style={{ marginBottom: '12px' }}><span>{msg}</span></div>}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {list.map((g) => (
              <div key={g.id} style={{ padding: '18px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg-card)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ fontWeight: 700, color: 'var(--text-heading)' }}>{g.nama_lengkap}</h4>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>@{g.username} • {g.email || '-'}</div>
                  </div>
                  <span className={`badge ${g.is_active ? 'badge-success' : 'badge-secondary'}`}>
                    {g.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '10px 0' }}>
                  <i className="fas fa-user-graduate" /> Siswa bimbingan: <strong>{g.jumlah_siswa}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
                  <button
                    onClick={() => {
                      setForm({ id: g.id, username: g.username, nama_lengkap: g.nama_lengkap, email: g.email || '', password: '' });
                      setShowModal(true);
                    }}
                    className="btn btn-outline btn-sm"
                  >
                    <i className="fas fa-edit" />
                  </button>
                  <button onClick={() => handleToggle(g.id)} className="btn btn-outline btn-sm">
                    <i className="fas fa-power-off" />
                  </button>
                  <button onClick={() => handleDelete(g)} className="btn btn-danger btn-sm">
                    <i className="fas fa-trash" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {showModal && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>{form.id ? 'Edit Pembimbing' : 'Tambah Pembimbing'}</h3>
                  <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
                </div>
                <div className="modal-body">
                  <form onSubmit={handleSave}>
                    <div className="form-group">
                      <label>Username</label>
                      <input required disabled={Boolean(form.id)} className="form-control" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Nama Lengkap</label>
                      <input required className="form-control" value={form.nama_lengkap} onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Email</label>
                      <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Password {form.id ? '(opsional)' : '(min. 6)'}</label>
                      <input type="password" required={!form.id} minLength={6} className="form-control" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                    </div>
                    <button type="submit" className="btn btn-primary w-full">Simpan</button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
