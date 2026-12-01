'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AdminSiswaPage() {
  const [siswaList, setSiswaList] = useState<any[]>([]);
  const [penempatanList, setPenempatanList] = useState<any[]>([]);
  const [pembimbingList, setPembimbingList] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('ALL');
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    nama_lengkap: '',
    nisn: '',
    kelas: 'XII ELIN 1',
    email: '',
    no_hp: '',
    password: '',
  });

  const [assignTarget, setAssignTarget] = useState<any>(null);
  const [assignForm, setAssignForm] = useState({ penempatan_id: '', pembimbing_id: '' });

  const loadData = async () => {
    const res = await apiFetch('/admin/siswa');
    setSiswaList(res.data || []);
    setPenempatanList(res.penempatanList || []);
    setPembimbingList(res.pembimbingList || []);
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const flash = (type: string, text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/admin/siswa', { method: 'POST', body: JSON.stringify(addForm) });
      flash('success', res.message);
      setShowAdd(false);
      setAddForm({ nama_lengkap: '', nisn: '', kelas: 'XII ELIN 1', email: '', no_hp: '', password: '' });
      loadData();
    } catch (err: any) {
      flash('danger', err.message);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch(`/admin/siswa/${assignTarget.id}/assign`, {
        method: 'PUT',
        body: JSON.stringify({
          penempatan_id: assignForm.penempatan_id || null,
          pembimbing_id: assignForm.pembimbing_id || null,
        }),
      });
      flash('success', res.message);
      setAssignTarget(null);
      loadData();
    } catch (err: any) {
      flash('danger', err.message);
    }
  };

  const handleReset = async (s: any) => {
    if (!confirm(`Reset password ${s.nama_lengkap} ke NISN (${s.nisn})?`)) return;
    try {
      const res = await apiFetch(`/admin/siswa/${s.id}/reset-password`, { method: 'POST' });
      flash('success', res.message);
    } catch (err: any) {
      flash('danger', err.message);
    }
  };

  const handleDelete = async (s: any) => {
    if (!confirm(`Hapus siswa ${s.nama_lengkap}? Semua data presensi & jurnalnya akan ikut terhapus.`)) return;
    try {
      const res = await apiFetch(`/admin/siswa/${s.id}`, { method: 'DELETE' });
      flash('success', res.message);
      loadData();
    } catch (err: any) {
      flash('danger', err.message);
    }
  };

  const uniqueKelas = Array.from(new Set(siswaList.map((s) => s.kelas)));
  const filtered = siswaList.filter((s) => {
    const matchSearch =
      s.nama_lengkap.toLowerCase().includes(search.toLowerCase()) ||
      String(s.nisn).includes(search);
    const matchKelas = kelasFilter === 'ALL' || s.kelas === kelasFilter;
    return matchSearch && matchKelas;
  });

  return (
    <AppShell title="Data Siswa" allowedRoles={['admin', 'pembimbing']}>
      {() => (
        <div>
          {msg && (
            <div className={`alert alert-${msg.type}`} style={{ marginBottom: '16px' }}>
              <span>{msg.text}</span>
            </div>
          )}

          <div className="card">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                <input
                  type="text"
                  className="form-control"
                  style={{ width: '220px' }}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama / NISN..."
                />
                <button
                  onClick={() => setKelasFilter('ALL')}
                  className={`btn btn-sm ${kelasFilter === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
                >
                  Semua ({siswaList.length})
                </button>
                {uniqueKelas.map((k) => (
                  <button
                    key={k}
                    onClick={() => setKelasFilter(k)}
                    className={`btn btn-sm ${kelasFilter === k ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <button onClick={() => setShowAdd(true)} className="btn btn-primary btn-sm">
                <i className="fas fa-plus" /> Tambah Siswa
              </button>
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>NISN</th>
                    <th>Kelas</th>
                    <th>Penempatan</th>
                    <th>Pembimbing</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.nama_lengkap}</strong></td>
                      <td><code>{s.nisn}</code></td>
                      <td><span className="badge badge-info">{s.kelas}</span></td>
                      <td>
                        {s.nama_perusahaan ? (
                          <span className="badge badge-primary">{s.nama_perusahaan}</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Belum ditempatkan</span>
                        )}
                      </td>
                      <td>{s.nama_pembimbing || '-'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button
                          onClick={() => {
                            setAssignTarget(s);
                            setAssignForm({
                              penempatan_id: s.penempatan_id ? String(s.penempatan_id) : '',
                              pembimbing_id: s.pembimbing_id ? String(s.pembimbing_id) : '',
                            });
                          }}
                          title="Assign Penempatan & Pembimbing"
                          className="btn btn-outline btn-sm"
                          style={{ marginRight: '6px' }}
                        >
                          <i className="fas fa-map-marker-alt" />
                        </button>
                        <button
                          onClick={() => handleReset(s)}
                          title="Reset Password ke NISN"
                          className="btn btn-outline btn-sm"
                          style={{ marginRight: '6px' }}
                        >
                          <i className="fas fa-key" />
                        </button>
                        <button
                          onClick={() => handleDelete(s)}
                          title="Hapus Siswa"
                          className="btn btn-danger btn-sm"
                        >
                          <i className="fas fa-trash" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {showAdd && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>Tambah Siswa Baru</h3>
                  <button className="modal-close" onClick={() => setShowAdd(false)}>&times;</button>
                </div>
                <div className="modal-body">
                  <form onSubmit={handleAdd}>
                    <div className="form-group">
                      <label>Nama Lengkap</label>
                      <input required className="form-control" value={addForm.nama_lengkap} onChange={(e) => setAddForm({ ...addForm, nama_lengkap: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>NISN</label>
                      <input required className="form-control" value={addForm.nisn} onChange={(e) => setAddForm({ ...addForm, nisn: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Kelas</label>
                      <select className="form-control" value={addForm.kelas} onChange={(e) => setAddForm({ ...addForm, kelas: e.target.value })}>
                        <option value="XII ELIN 1">XII ELIN 1</option>
                        <option value="XII ELIN 2">XII ELIN 2</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Email</label>
                      <input className="form-control" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>No. HP</label>
                      <input className="form-control" value={addForm.no_hp} onChange={(e) => setAddForm({ ...addForm, no_hp: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Password (min. 6)</label>
                      <input required type="password" minLength={6} className="form-control" value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} />
                    </div>
                    <button type="submit" className="btn btn-primary w-full">Simpan Siswa</button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {assignTarget && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>Assign Penempatan — {assignTarget.nama_lengkap}</h3>
                  <button className="modal-close" onClick={() => setAssignTarget(null)}>&times;</button>
                </div>
                <div className="modal-body">
                  <form onSubmit={handleAssign}>
                    <div className="form-group">
                      <label>Lokasi Penempatan</label>
                      <select className="form-control" value={assignForm.penempatan_id} onChange={(e) => setAssignForm({ ...assignForm, penempatan_id: e.target.value })}>
                        <option value="">-- Belum Ditempatkan --</option>
                        {penempatanList.map((p) => (
                          <option key={p.id} value={p.id}>{p.nama_perusahaan}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Guru Pembimbing</label>
                      <select className="form-control" value={assignForm.pembimbing_id} onChange={(e) => setAssignForm({ ...assignForm, pembimbing_id: e.target.value })}>
                        <option value="">-- Belum Ditentukan --</option>
                        {pembimbingList.map((g) => (
                          <option key={g.id} value={g.id}>{g.nama_lengkap}</option>
                        ))}
                      </select>
                    </div>
                    <button type="submit" className="btn btn-primary w-full">Simpan Penempatan</button>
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
