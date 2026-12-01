'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatTanggalID, getFotoUrl } from '@/lib/api';

export default function AdminPengajuanPage() {
  const [list, setList] = useState<any[]>([]);
  const [counts, setCounts] = useState({ pending: 0, disetujui: 0, revisi: 0, ditolak: 0 });
  const [status, setStatus] = useState('');
  const [kelas, setKelas] = useState('');
  const [reviewItem, setReviewItem] = useState<any>(null);
  const [reviewForm, setReviewForm] = useState({ status: 'disetujui', catatan_admin: '' });
  const [error, setError] = useState('');

  const loadData = async () => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (kelas) qs.set('kelas', kelas);
    const res = await apiFetch(`/admin/pengajuan?${qs.toString()}`);
    setList(res.data || []);
    setCounts(res.counts || { pending: 0, disetujui: 0, revisi: 0, ditolak: 0 });
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, [status, kelas]);

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/admin/pengajuan/${reviewItem.id}/review`, {
        method: 'PUT',
        body: JSON.stringify(reviewForm),
      });
      setReviewItem(null);
      loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <AppShell title="Pengajuan PKL" allowedRoles={['admin', 'pembimbing']}>
      {() => (
        <div>
          <div className="stats-grid">
            <div className="stat-card warning">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Pending</h3><div className="stat-value">{counts.pending}</div></div>
                <div className="stat-icon"><i className="fas fa-hourglass-half" /></div>
              </div>
            </div>
            <div className="stat-card success">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Disetujui</h3><div className="stat-value">{counts.disetujui}</div></div>
                <div className="stat-icon"><i className="fas fa-check-circle" /></div>
              </div>
            </div>
            <div className="stat-card info">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Revisi</h3><div className="stat-value">{counts.revisi}</div></div>
                <div className="stat-icon"><i className="fas fa-edit" /></div>
              </div>
            </div>
            <div className="stat-card primary">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Ditolak</h3><div className="stat-value">{counts.ditolak}</div></div>
                <div className="stat-icon"><i className="fas fa-times-circle" /></div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
              <h3 className="card-title">
                <i className="fas fa-file-signature" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                Verifikasi Pengajuan PKL
              </h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select className="form-control" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">Semua Status</option>
                  <option value="pending">Pending</option>
                  <option value="revisi">Revisi</option>
                  <option value="disetujui">Disetujui</option>
                  <option value="ditolak">Ditolak</option>
                  <option value="mutasi">Mutasi</option>
                </select>
                <select className="form-control" style={{ width: 'auto' }} value={kelas} onChange={(e) => setKelas(e.target.value)}>
                  <option value="">Semua Kelas</option>
                  <option value="XII ELIN 1">XII ELIN 1</option>
                  <option value="XII ELIN 2">XII ELIN 2</option>
                </select>
              </div>
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>Perusahaan</th>
                    <th>Periode</th>
                    <th>Dokumen</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => (
                    <tr key={p.id} style={p.status === 'mutasi' ? { opacity: 0.6 } : undefined}>
                      <td>
                        <strong>{p.nama_lengkap}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.kelas} • {p.nisn}</div>
                      </td>
                      <td>
                        <strong>{p.nama_perusahaan}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.alamat_perusahaan}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                        {formatTanggalID(p.tanggal_mulai)}<br />s/d {formatTanggalID(p.tanggal_selesai)}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {p.surat_permohonan && (
                          <a href={getFotoUrl(p.surat_permohonan, 'pengajuan') || ''} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ marginRight: '4px' }}>
                            <i className="fas fa-file-alt" />
                          </a>
                        )}
                        {p.surat_balasan && (
                          <a href={getFotoUrl(p.surat_balasan, 'pengajuan') || ''} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ marginRight: '4px' }}>
                            <i className="fas fa-file-signature" />
                          </a>
                        )}
                        {p.dokumen_pendukung && (
                          <a href={getFotoUrl(p.dokumen_pendukung, 'pengajuan') || ''} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                            <i className="fas fa-paperclip" />
                          </a>
                        )}
                      </td>
                      <td><StatusBadge status={p.status} /></td>
                      <td>
                        {['pending', 'revisi'].includes(p.status) && (
                          <button
                            onClick={() => {
                              setError('');
                              setReviewItem(p);
                              setReviewForm({ status: 'disetujui', catatan_admin: p.catatan_admin || '' });
                            }}
                            className="btn btn-primary btn-sm"
                          >
                            <i className="fas fa-check" /> Review
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {reviewItem && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>Verifikasi Pengajuan PKL</h3>
                  <button className="modal-close" onClick={() => setReviewItem(null)}>&times;</button>
                </div>
                <div className="modal-body">
                  {error && <div className="alert alert-danger" style={{ marginBottom: '12px' }}><span>{error}</span></div>}
                  <p style={{ fontSize: '0.85rem', marginBottom: '12px' }}>
                    <strong>{reviewItem.nama_lengkap}</strong> → <strong>{reviewItem.nama_perusahaan}</strong>
                  </p>
                  <form onSubmit={handleReview}>
                    <div className="form-group">
                      <label>Keputusan</label>
                      <select className="form-control" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}>
                        <option value="disetujui">Setujui (Otomatis buat Penempatan)</option>
                        <option value="revisi">Minta Revisi</option>
                        <option value="ditolak">Tolak</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Catatan Admin</label>
                      <textarea rows={3} required={['revisi', 'ditolak'].includes(reviewForm.status)} className="form-control" value={reviewForm.catatan_admin} onChange={(e) => setReviewForm({ ...reviewForm, catatan_admin: e.target.value })} />
                    </div>
                    <button type="submit" className="btn btn-primary w-full">Simpan Keputusan</button>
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
