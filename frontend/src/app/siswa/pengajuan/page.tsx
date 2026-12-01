'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatTanggalID, getFotoUrl } from '@/lib/api';

export default function SiswaPengajuanPage() {
  const [info, setInfo] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    nama_perusahaan: '',
    alamat_perusahaan: '',
    bidang_usaha: '',
    nama_pimpinan: '',
    no_telp_perusahaan: '',
    email_perusahaan: '',
    latitude: '',
    longitude: '',
    tanggal_mulai: '',
    tanggal_selesai: '',
  });
  const [files, setFiles] = useState<{ sp?: File; sb?: File; dp?: File }>({});
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    const res = await apiFetch('/siswa/pengajuan');
    setInfo(res);
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v) fd.append(k, v);
    });
    if (files.sp) fd.append('surat_permohonan', files.sp);
    if (files.sb) fd.append('surat_balasan', files.sb);
    if (files.dp) fd.append('dokumen_pendukung', files.dp);
    try {
      await apiFetch('/siswa/pengajuan', { method: 'POST', body: fd });
      setShowModal(false);
      setMsg('Pengajuan PKL berhasil dikirim!');
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Hapus pengajuan ini?')) return;
    await apiFetch(`/siswa/pengajuan/${id}`, { method: 'DELETE' });
    loadData();
  };

  const hasPending = (info?.data || []).some((r: any) => ['pending', 'revisi'].includes(r.status));

  return (
    <AppShell title="Pengajuan PKL" allowedRoles={['siswa']}>
      {() => (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fas fa-file-signature" style={{ marginRight: '8px', color: 'var(--primary)' }} />
              Pengajuan Tempat PKL
            </h3>
            {!hasPending && (
              <button onClick={() => setShowModal(true)} className="btn btn-primary btn-sm">
                <i className="fas fa-plus" /> {info?.hasActivePlacement ? 'Ajukan Pindah Lokasi' : 'Ajukan Baru'}
              </button>
            )}
          </div>

          {msg && <div className="alert alert-success" style={{ marginBottom: '12px' }}><span>{msg}</span></div>}
          {info?.hasActivePlacement && (
            <div className="alert alert-success" style={{ marginBottom: '14px' }}>
              <span>Lokasi PKL aktif saat ini: <strong>{info.activePlacementName}</strong></span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {(info?.data || []).map((p: any) => (
              <div key={p.id} style={{ padding: '16px', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div>
                    <h4 style={{ fontWeight: 700, color: 'var(--text-heading)' }}>{p.nama_perusahaan}</h4>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{p.alamat_perusahaan}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      Periode: {formatTanggalID(p.tanggal_mulai)} — {formatTanggalID(p.tanggal_selesai)}
                    </div>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                {p.catatan_admin && (
                  <div className="alert alert-warning" style={{ marginTop: '10px', padding: '8px 12px', fontSize: '0.8rem' }}>
                    <span><strong>Catatan Admin:</strong> {p.catatan_admin}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {p.surat_permohonan && (
                      <a href={getFotoUrl(p.surat_permohonan, 'pengajuan') || ''} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                        <i className="fas fa-file-alt" /> Permohonan
                      </a>
                    )}
                    {p.surat_balasan && (
                      <a href={getFotoUrl(p.surat_balasan, 'pengajuan') || ''} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                        <i className="fas fa-file-signature" /> Balasan
                      </a>
                    )}
                  </div>
                  {['pending', 'revisi'].includes(p.status) && (
                    <button onClick={() => handleDelete(p.id)} className="btn btn-danger btn-sm">
                      <i className="fas fa-trash" /> Hapus
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {showModal && (
            <div className="modal-overlay active">
              <div className="modal" style={{ maxWidth: '520px' }}>
                <div className="modal-header">
                  <h3>Form Pengajuan Tempat PKL</h3>
                  <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
                </div>
                <div className="modal-body">
                  <form onSubmit={handleSubmit}>
                    <div className="form-group">
                      <label>Nama Perusahaan *</label>
                      <input required className="form-control" value={form.nama_perusahaan} onChange={(e) => setForm({ ...form, nama_perusahaan: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Alamat Perusahaan *</label>
                      <textarea required rows={2} className="form-control" value={form.alamat_perusahaan} onChange={(e) => setForm({ ...form, alamat_perusahaan: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="form-group">
                        <label>Tanggal Mulai *</label>
                        <input type="date" required className="form-control" value={form.tanggal_mulai} onChange={(e) => setForm({ ...form, tanggal_mulai: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Tanggal Selesai *</label>
                        <input type="date" required className="form-control" value={form.tanggal_selesai} onChange={(e) => setForm({ ...form, tanggal_selesai: e.target.value })} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="form-group">
                        <label>Latitude</label>
                        <input className="form-control" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Longitude</label>
                        <input className="form-control" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Surat Permohonan</label>
                      <input type="file" className="form-control" onChange={(e) => setFiles({ ...files, sp: e.target.files?.[0] })} />
                    </div>
                    <div className="form-group">
                      <label>Surat Balasan</label>
                      <input type="file" className="form-control" onChange={(e) => setFiles({ ...files, sb: e.target.files?.[0] })} />
                    </div>
                    <div className="form-group">
                      <label>Dokumen Pendukung</label>
                      <input type="file" className="form-control" onChange={(e) => setFiles({ ...files, dp: e.target.files?.[0] })} />
                    </div>
                    <button type="submit" className="btn btn-primary w-full">Kirim Pengajuan</button>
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
