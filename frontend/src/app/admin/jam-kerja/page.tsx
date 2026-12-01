'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatJam, formatTanggalID } from '@/lib/api';

export default function AdminJamKerjaPage() {
  const [list, setList] = useState<any[]>([]);
  const [status, setStatus] = useState('pending');
  const [reviewItem, setReviewItem] = useState<any>(null);
  const [form, setForm] = useState({ status: 'disetujui', catatan_admin: '' });

  const loadData = async () => {
    const res = await apiFetch(`/admin/jam-kerja?status=${status}`);
    setList(res.data || []);
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, [status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/admin/jam-kerja/${reviewItem.id}/review`, {
      method: 'PUT',
      body: JSON.stringify(form),
    });
    setReviewItem(null);
    loadData();
  };

  return (
    <AppShell title="Validasi Jam Kerja" allowedRoles={['admin', 'pembimbing']}>
      {() => (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fas fa-clock" style={{ marginRight: '8px', color: 'var(--primary)' }} />
              Validasi Pengajuan Jam Kerja
            </h3>
            <select className="form-control" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="pending">Pending</option>
              <option value="disetujui">Disetujui</option>
              <option value="ditolak">Ditolak</option>
              <option value="all">Semua</option>
            </select>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Siswa</th>
                  <th>Jam Masuk</th>
                  <th>Jam Pulang</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td>{formatTanggalID(r.created_at)}</td>
                    <td>
                      <strong>{r.nama_lengkap}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.kelas} • {r.nama_perusahaan || '-'}</div>
                    </td>
                    <td><strong>{formatJam(r.jam_masuk)}</strong></td>
                    <td><strong>{formatJam(r.jam_pulang)}</strong></td>
                    <td><StatusBadge status={r.status} /></td>
                    <td>
                      <button
                        onClick={() => {
                          setReviewItem(r);
                          setForm({ status: 'disetujui', catatan_admin: r.catatan_admin || '' });
                        }}
                        className="btn btn-primary btn-sm"
                      >
                        <i className="fas fa-check" /> Validasi
                      </button>
                    </td>
                  </tr>
                ))}
                {list.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      Tidak ada pengajuan jam kerja.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {reviewItem && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>Validasi Jam Kerja</h3>
                  <button className="modal-close" onClick={() => setReviewItem(null)}>&times;</button>
                </div>
                <div className="modal-body">
                  <p style={{ fontSize: '0.85rem', marginBottom: '12px' }}>
                    <strong>{reviewItem.nama_lengkap}</strong>: {formatJam(reviewItem.jam_masuk)} – {formatJam(reviewItem.jam_pulang)}
                  </p>
                  <form onSubmit={handleSubmit}>
                    <div className="form-group">
                      <label>Keputusan</label>
                      <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                        <option value="disetujui">Disetujui</option>
                        <option value="ditolak">Ditolak</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Catatan (opsional)</label>
                      <textarea rows={3} className="form-control" value={form.catatan_admin} onChange={(e) => setForm({ ...form, catatan_admin: e.target.value })} />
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
