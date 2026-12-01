'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatTanggalID, getFotoUrl } from '@/lib/api';

export default function SiswaJurnalPage() {
  const [list, setList] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [laporanFile, setLaporanFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);

  const loadData = async () => {
    const res = await apiFetch('/siswa/jurnal');
    setList(res.data || []);
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const openAdd = () => {
    setEditId(null);
    setTanggal(new Date().toISOString().slice(0, 10));
    setJudul('');
    setDeskripsi('');
    setFotoFile(null);
    setLaporanFile(null);
    setShowModal(true);
  };

  const openEdit = (j: any) => {
    setEditId(j.id);
    setTanggal(String(j.tanggal).slice(0, 10));
    setJudul(j.judul_kegiatan);
    setDeskripsi(j.deskripsi_kegiatan);
    setFotoFile(null);
    setLaporanFile(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('tanggal', tanggal);
    fd.append('judul_kegiatan', judul);
    fd.append('deskripsi_kegiatan', deskripsi);
    if (fotoFile) fd.append('foto_kegiatan', fotoFile);
    if (laporanFile) fd.append('file_laporan', laporanFile);
    try {
      if (editId) {
        await apiFetch(`/siswa/jurnal/${editId}`, { method: 'PUT', body: fd });
        setMsg({ type: 'success', text: 'Jurnal berhasil diperbarui.' });
      } else {
        await apiFetch('/siswa/jurnal', { method: 'POST', body: fd });
        setMsg({ type: 'success', text: 'Jurnal berhasil ditambahkan.' });
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setMsg({ type: 'danger', text: err.message });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Hapus jurnal ini?')) return;
    await apiFetch(`/siswa/jurnal/${id}`, { method: 'DELETE' });
    loadData();
  };

  return (
    <AppShell title="Jurnal PKL" allowedRoles={['siswa']}>
      {() => (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fas fa-book-open" style={{ marginRight: '8px', color: 'var(--primary)' }} />
              Jurnal Kegiatan Harian ({list.length})
            </h3>
            <button onClick={openAdd} className="btn btn-primary btn-sm">
              <i className="fas fa-plus" /> Tulis Jurnal
            </button>
          </div>

          {msg && <div className={`alert alert-${msg.type}`} style={{ marginBottom: '14px' }}><span>{msg.text}</span></div>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {list.map((j) => (
              <div key={j.id} style={{ padding: '16px', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg-card)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{formatTanggalID(j.tanggal)}</div>
                    <h4 style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-heading)', margin: '4px 0' }}>{j.judul_kegiatan}</h4>
                  </div>
                  <StatusBadge status={j.status} />
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: '8px 0', whiteSpace: 'pre-line' }}>{j.deskripsi_kegiatan}</p>
                {j.catatan_pembimbing && (
                  <div className="alert alert-warning" style={{ padding: '8px 12px', fontSize: '0.8rem', marginBottom: '10px' }}>
                    <span><strong>Catatan:</strong> {j.catatan_pembimbing}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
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
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button onClick={() => openEdit(j)} className="btn btn-outline btn-sm"><i className="fas fa-edit" /></button>
                    <button onClick={() => handleDelete(j.id)} className="btn btn-danger btn-sm"><i className="fas fa-trash" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {showModal && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3>{editId ? 'Edit Jurnal' : 'Tulis Jurnal Harian'}</h3>
                  <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
                </div>
                <div className="modal-body">
                  <form onSubmit={handleSubmit}>
                    <div className="form-group">
                      <label>Tanggal</label>
                      <input type="date" required className="form-control" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label>Judul Kegiatan</label>
                      <input required className="form-control" value={judul} onChange={(e) => setJudul(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label>Deskripsi Kegiatan</label>
                      <textarea required rows={4} className="form-control" value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label>Foto Kegiatan (opsional)</label>
                      <input type="file" accept="image/*" className="form-control" onChange={(e) => setFotoFile(e.target.files?.[0] || null)} />
                    </div>
                    <div className="form-group">
                      <label>File Laporan PDF/DOCX (opsional)</label>
                      <input type="file" accept=".pdf,.doc,.docx" className="form-control" onChange={(e) => setLaporanFile(e.target.files?.[0] || null)} />
                    </div>
                    <button type="submit" className="btn btn-primary w-full">Simpan Jurnal</button>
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
