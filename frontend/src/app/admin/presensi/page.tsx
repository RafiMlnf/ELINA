'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, API_URL, formatJam, formatTanggalID, getFotoUrl } from '@/lib/api';

export default function AdminPresensiPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [siswaId, setSiswaId] = useState('');
  const [status, setStatus] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [siswaList, setSiswaList] = useState<any[]>([]);
  const [summary, setSummary] = useState({ hadir: 0, izin: 0, sakit: 0, alpha: 0 });
  const [detail, setDetail] = useState<any>(null);

  const loadData = async () => {
    const qs = new URLSearchParams({ from, to });
    if (siswaId) qs.set('siswa_id', siswaId);
    if (status) qs.set('status', status);
    const res = await apiFetch(`/admin/presensi?${qs.toString()}`);
    setData(res.data || []);
    setSiswaList(res.siswaList || []);
    setSummary(res.summary || { hadir: 0, izin: 0, sakit: 0, alpha: 0 });
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, [from, to, siswaId, status]);

  const exportUrl = () => {
    const qs = new URLSearchParams({ from, to });
    if (siswaId) qs.set('siswa_id', siswaId);
    if (status) qs.set('status', status);
    return `${API_URL}/admin/presensi/export?${qs.toString()}`;
  };

  return (
    <AppShell title="Rekap Presensi" allowedRoles={['admin', 'pembimbing']}>
      {() => (
        <div>
          <div className="stats-grid">
            <div className="stat-card success">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Hadir</h3><div className="stat-value">{summary.hadir}</div></div>
                <div className="stat-icon"><i className="fas fa-check-circle" /></div>
              </div>
            </div>
            <div className="stat-card info">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Izin</h3><div className="stat-value">{summary.izin}</div></div>
                <div className="stat-icon"><i className="fas fa-envelope-open-text" /></div>
              </div>
            </div>
            <div className="stat-card warning">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Sakit</h3><div className="stat-value">{summary.sakit}</div></div>
                <div className="stat-icon"><i className="fas fa-notes-medical" /></div>
              </div>
            </div>
            <div className="stat-card primary">
              <div className="stat-card-body">
                <div className="stat-info"><h3>Alpha</h3><div className="stat-value">{summary.alpha}</div></div>
                <div className="stat-icon"><i className="fas fa-times-circle" /></div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <input type="date" className="form-control" style={{ width: 'auto' }} value={from} onChange={(e) => setFrom(e.target.value)} />
                <input type="date" className="form-control" style={{ width: 'auto' }} value={to} onChange={(e) => setTo(e.target.value)} />
                <select className="form-control" style={{ width: 'auto' }} value={siswaId} onChange={(e) => setSiswaId(e.target.value)}>
                  <option value="">Semua Siswa</option>
                  {siswaList.map((s) => (
                    <option key={s.id} value={s.id}>{s.nama_lengkap} ({s.kelas})</option>
                  ))}
                </select>
                <select className="form-control" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">Semua Status</option>
                  <option value="hadir">Hadir</option>
                  <option value="izin">Izin</option>
                  <option value="sakit">Sakit</option>
                  <option value="alpha">Alpha</option>
                </select>
              </div>
              <a href={exportUrl()} target="_blank" rel="noreferrer" className="btn btn-success btn-sm">
                <i className="fas fa-file-excel" /> Export Excel
              </a>
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Siswa</th>
                    <th>Perusahaan</th>
                    <th>Masuk</th>
                    <th>Keluar</th>
                    <th>Jarak</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((r) => (
                    <tr key={r.id} onClick={() => setDetail(r)} style={{ cursor: 'pointer' }}>
                      <td>{formatTanggalID(r.tanggal)}</td>
                      <td>
                        <strong>{r.nama_lengkap}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.kelas} • {r.nisn}</div>
                      </td>
                      <td>{r.nama_perusahaan || '-'}</td>
                      <td>{formatJam(r.jam_masuk)}</td>
                      <td>{formatJam(r.jam_keluar)}</td>
                      <td>{r.jarak_masuk !== null ? `${r.jarak_masuk} m` : '-'}</td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {detail && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>Detail Presensi — {detail.nama_lengkap}</h3>
                  <button className="modal-close" onClick={() => setDetail(null)}>&times;</button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {formatTanggalID(detail.tanggal)} • {detail.kelas} • <StatusBadge status={detail.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Jam Masuk</div>
                      <div style={{ fontWeight: 700 }}>{formatJam(detail.jam_masuk)}</div>
                      {detail.jarak_masuk !== null && <div style={{ fontSize: '0.75rem' }}>Jarak: {detail.jarak_masuk} m</div>}
                    </div>
                    <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Jam Keluar</div>
                      <div style={{ fontWeight: 700 }}>{formatJam(detail.jam_keluar)}</div>
                      {detail.jarak_keluar !== null && <div style={{ fontSize: '0.75rem' }}>Jarak: {detail.jarak_keluar} m</div>}
                    </div>
                  </div>
                  {detail.keterangan && <p style={{ fontSize: '0.85rem' }}><strong>Keterangan:</strong> {detail.keterangan}</p>}
                  {(detail.foto_masuk || detail.foto_keluar) && (
                    <div className="grid grid-cols-2 gap-3">
                      {detail.foto_masuk && (
                        <img src={getFotoUrl(detail.foto_masuk, 'presensi') || ''} alt="Masuk" style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '8px' }} />
                      )}
                      {detail.foto_keluar && (
                        <img src={getFotoUrl(detail.foto_keluar, 'presensi') || ''} alt="Keluar" style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '8px' }} />
                      )}
                    </div>
                  )}
                  {detail.lat_masuk && detail.lng_masuk && (
                    <a href={`https://maps.google.com/?q=${detail.lat_masuk},${detail.lng_masuk}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                      <i className="fas fa-map-marked-alt" /> Lihat Lokasi di Google Maps
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
