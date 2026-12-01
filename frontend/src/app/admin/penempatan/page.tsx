'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch, formatTanggalID } from '@/lib/api';

declare global {
  interface Window {
    L: any;
  }
}

const EMPTY_FORM = {
  id: null as number | null,
  nama_perusahaan: '',
  alamat: '',
  latitude: '-7.2162',
  longitude: '107.9015',
  radius_meter: '100',
  kontak_perusahaan: '',
  tanggal_mulai: '',
  tanggal_selesai: '',
};

export default function AdminPenempatanPage() {
  const [list, setList] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [osmQuery, setOsmQuery] = useState('');
  const [osmResults, setOsmResults] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstRef = useRef<any>(null);

  const loadData = async () => {
    const res = await apiFetch('/admin/penempatan');
    setList(res.data || []);
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  useEffect(() => {
    if (!mapRef.current || typeof window === 'undefined' || !window.L) return;
    if (mapInstRef.current) {
      mapInstRef.current.remove();
      mapInstRef.current = null;
    }
    const L = window.L;
    const center = list.length ? [Number(list[0].latitude), Number(list[0].longitude)] : [-7.2162, 107.9015];
    const map = L.map(mapRef.current).setView(center, 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const bounds: any[] = [];
    list.forEach((p) => {
      const lat = Number(p.latitude);
      const lng = Number(p.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;
      bounds.push([lat, lng]);
      L.marker([lat, lng])
        .addTo(map)
        .bindPopup(`<strong>${p.nama_perusahaan}</strong><br/>${p.alamat}<br/>Radius: ${p.radius_meter}m`);
      L.circle([lat, lng], {
        radius: Number(p.radius_meter) || 100,
        color: '#1c398e',
        fillColor: '#1c398e',
        fillOpacity: 0.15,
      }).addTo(map);
    });
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [25, 25] });
    mapInstRef.current = map;

    return () => {
      if (mapInstRef.current) {
        mapInstRef.current.remove();
        mapInstRef.current = null;
      }
    };
  }, [list]);

  const searchOSM = async () => {
    if (osmQuery.trim().length < 3) return;
    const res = await apiFetch(`/admin/osm-search?q=${encodeURIComponent(osmQuery)}`);
    setOsmResults(Array.isArray(res) ? res : []);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      radius_meter: Number(form.radius_meter) || 100,
    };
    if (form.id) {
      await apiFetch(`/admin/penempatan/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      setMsg('Penempatan diperbarui.');
    } else {
      await apiFetch('/admin/penempatan', { method: 'POST', body: JSON.stringify(payload) });
      setMsg('Penempatan ditambahkan.');
    }
    setShowModal(false);
    setForm(EMPTY_FORM);
    loadData();
    setTimeout(() => setMsg(''), 3000);
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Nonaktifkan lokasi "${name}"?`)) return;
    await apiFetch(`/admin/penempatan/${id}`, { method: 'DELETE' });
    loadData();
  };

  const totalSiswa = list.reduce((acc, item) => acc + (item.jumlah_siswa || 0), 0);

  return (
    <AppShell title="Penempatan PKL" allowedRoles={['admin', 'pembimbing']}>
      {() => (
        <div>
          {msg && (
            <div className="alert alert-success" style={{ marginBottom: '16px' }}>
              <span>{msg}</span>
            </div>
          )}

          <div className="card mb-3">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <i className="fas fa-building" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Daftar Lokasi Penempatan ({list.length} Lokasi • {totalSiswa} Siswa)
                </h3>
              </div>
              <button
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setOsmResults([]);
                  setShowModal(true);
                }}
                className="btn btn-primary btn-sm"
              >
                <i className="fas fa-plus" /> Tambah Lokasi
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3 table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Perusahaan</th>
                      <th>Periode</th>
                      <th>Radius</th>
                      <th>Siswa</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.nama_perusahaan}</strong>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.alamat}</div>
                        </td>
                        <td style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                          {formatTanggalID(p.tanggal_mulai)}<br />s/d {formatTanggalID(p.tanggal_selesai)}
                        </td>
                        <td><span className="badge badge-info">{p.radius_meter}m</span></td>
                        <td><span className="badge badge-primary">{p.jumlah_siswa}</span></td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <button
                            onClick={() => {
                              setForm({
                                id: p.id,
                                nama_perusahaan: p.nama_perusahaan,
                                alamat: p.alamat,
                                latitude: String(p.latitude),
                                longitude: String(p.longitude),
                                radius_meter: String(p.radius_meter),
                                kontak_perusahaan: p.kontak_perusahaan || '',
                                tanggal_mulai: p.tanggal_mulai ? String(p.tanggal_mulai).slice(0, 10) : '',
                                tanggal_selesai: p.tanggal_selesai ? String(p.tanggal_selesai).slice(0, 10) : '',
                              });
                              setShowModal(true);
                            }}
                            className="btn btn-outline btn-sm"
                            style={{ marginRight: '6px' }}
                          >
                            <i className="fas fa-edit" />
                          </button>
                          <button
                            onClick={() => handleDelete(p.id, p.nama_perusahaan)}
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

              <div className="lg:col-span-2">
                <div ref={mapRef} style={{ height: '380px', borderRadius: 'var(--radius-sm)', zIndex: 1 }} />
              </div>
            </div>
          </div>

          {showModal && (
            <div className="modal-overlay active">
              <div className="modal" style={{ maxWidth: '520px' }}>
                <div className="modal-header">
                  <h3>{form.id ? 'Edit Penempatan' : 'Tambah Lokasi Penempatan'}</h3>
                  <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
                </div>
                <div className="modal-body">
                  <div className="form-group">
                    <label>Cari Lokasi (OpenStreetMap)</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        className="form-control"
                        value={osmQuery}
                        onChange={(e) => setOsmQuery(e.target.value)}
                        placeholder="Ketik nama perusahaan / alamat..."
                      />
                      <button type="button" onClick={searchOSM} className="btn btn-outline btn-sm">
                        <i className="fas fa-search" />
                      </button>
                    </div>
                    {osmResults.length > 0 && (
                      <div style={{ maxHeight: '120px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px', marginTop: '6px' }}>
                        {osmResults.map((r, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setForm({
                                ...form,
                                nama_perusahaan: form.nama_perusahaan || r.display_name.split(',')[0],
                                alamat: r.display_name,
                                latitude: r.lat,
                                longitude: r.lon,
                              });
                              setOsmResults([]);
                            }}
                            style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', fontSize: '0.78rem', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border)', cursor: 'pointer', color: 'var(--text)' }}
                          >
                            {r.display_name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleSave}>
                    <div className="form-group">
                      <label>Nama Perusahaan</label>
                      <input required className="form-control" value={form.nama_perusahaan} onChange={(e) => setForm({ ...form, nama_perusahaan: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Alamat</label>
                      <textarea required rows={2} className="form-control" value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="form-group">
                        <label>Latitude</label>
                        <input required className="form-control" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Longitude</label>
                        <input required className="form-control" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Radius (m)</label>
                        <input required type="number" min={10} className="form-control" value={form.radius_meter} onChange={(e) => setForm({ ...form, radius_meter: e.target.value })} />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Kontak Perusahaan</label>
                      <input className="form-control" value={form.kontak_perusahaan} onChange={(e) => setForm({ ...form, kontak_perusahaan: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="form-group">
                        <label>Tanggal Mulai</label>
                        <input type="date" className="form-control" value={form.tanggal_mulai} onChange={(e) => setForm({ ...form, tanggal_mulai: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label>Tanggal Selesai</label>
                        <input type="date" className="form-control" value={form.tanggal_selesai} onChange={(e) => setForm({ ...form, tanggal_selesai: e.target.value })} />
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary w-full">
                      <i className="fas fa-save" /> Simpan Lokasi
                    </button>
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
