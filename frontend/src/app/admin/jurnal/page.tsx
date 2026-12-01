'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatTanggalID, getFotoUrl } from '@/lib/api';

export default function AdminJurnalPage() {
  const [list, setList] = useState<any[]>([]);
  const [siswaList, setSiswaList] = useState<any[]>([]);
  const [siswaId, setSiswaId] = useState('');
  const [status, setStatus] = useState('');
  const [reviewItem, setReviewItem] = useState<any>(null);
  const [reviewForm, setReviewForm] = useState({ status: 'disetujui', catatan_pembimbing: '' });

  const loadData = async () => {
    const qs = new URLSearchParams();
    if (siswaId) qs.set('siswa_id', siswaId);
    if (status) qs.set('status', status);
    const res = await apiFetch(`/admin/jurnal?${qs.toString()}`);
    setList(res.data || []);
    setSiswaList(res.siswaList || []);
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, [siswaId, status]);

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/admin/jurnal/${reviewItem.id}/review`, {
      method: 'PUT',
      body: JSON.stringify(reviewForm),
    });
    setReviewItem(null);
    loadData();
  };

  return (
    <AppShell title="Jurnal PKL" allowedRoles={['admin', 'pembimbing']}>
      {() => (
        <div>
          <div className="card mb-3">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
              <h3 className="card-title">
                <i className="fas fa-book" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                Daftar Jurnal Siswa ({list.length})
              </h3>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <select className="form-control" style={{ width: 'auto' }} value={siswaId} onChange={(e) => setSiswaId(e.target.value)}>
                  <option value="">Semua Siswa</option>
                  {siswaList.map((s) => (
                    <option key={s.id} value={s.id}>{s.nama_lengkap} ({s.kelas})</option>
                  ))}
                </select>
                <select className="form-control" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">Semua Status</option>
                  <option value="pending">Pending</option>
                  <option value="disetujui">Disetujui</option>
                  <option value="revisi">Revisi</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {list.map((j) => (
                <div key={j.id} style={{ padding: '16px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg-card)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <i className="far fa-calendar" /> {formatTanggalID(j.tanggal)} • <strong>{j.nama_lengkap}</strong> ({j.kelas})
                      </div>
                      <h4 style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-heading)', margin: '4px 0' }}>
                        {j.judul_kegiatan}
                      </h4>
                    </div>
                    <StatusBadge status={j.status} />
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '8px 0', whiteSpace: 'pre-line' }}>
                    {j.deskripsi_kegiatan}
                  </p>
                  {j.catatan_pembimbing && (
                    <div className="alert alert-warning" style={{ padding: '8px 12px', fontSize: '0.8rem', marginBottom: '10px' }}>
                      <span><strong>Catatan:</strong> {j.catatan_pembimbing}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      {j.foto_kegiatan && (
                        <a href={getFotoUrl(j.foto_kegiatan, 'jurnal') || ''} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                          <i className="fas fa-image" /> Foto
                        </a>
                      )}
                      {j.file_laporan && (
                        <a href={getFotoUrl(j.file_laporan, 'jurnal') || ''} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                          <i className="fas fa-file-pdf" /> Laporan
                        </a>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setReviewItem(j);
                        setReviewForm({ status: j.status === 'pending' ? 'disetujui' : j.status, catatan_pembimbing: j.catatan_pembimbing || '' });
                      }}
                      className="btn btn-primary btn-sm"
                    >
                      <i className="fas fa-check-circle" /> Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {reviewItem && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>Review Jurnal</h3>
                  <button className="modal-close" onClick={() => setReviewItem(null)}>&times;</button>
                </div>
                <div className="modal-body">
                  <p style={{ fontSize: '0.85rem', marginBottom: '12px' }}>
                    <strong>{reviewItem.nama_lengkap}</strong> — {reviewItem.judul_kegiatan}
                  </p>
                  <form onSubmit={handleReview}>
                    <div className="form-group">
                      <label>Status</label>
                      <select className="form-control" value={reviewForm.status} onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}>
                        <option value="disetujui">Disetujui</option>
                        <option value="revisi">Revisi</option>
                        <option value="pending">Pending</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Catatan Pembimbing</label>
                      <textarea rows={3} className="form-control" value={reviewForm.catatan_pembimbing} onChange={(e) => setReviewForm({ ...reviewForm, catatan_pembimbing: e.target.value })} />
                    </div>
                    <button type="submit" className="btn btn-primary w-full">Simpan Review</button>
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
