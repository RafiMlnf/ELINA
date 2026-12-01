'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatJam, formatTanggalID } from '@/lib/api';

export default function SiswaJamKerjaPage() {
  const [info, setInfo] = useState<any>(null);
  const [jamMasuk, setJamMasuk] = useState('08:00');
  const [jamPulang, setJamPulang] = useState('16:00');
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);

  const loadData = async () => {
    const res = await apiFetch('/siswa/jam-kerja');
    setInfo(res);
    if (res.active) {
      setJamMasuk(formatJam(res.active.jam_masuk));
      setJamPulang(formatJam(res.active.jam_pulang));
    }
  };

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiFetch('/siswa/jam-kerja', {
        method: 'POST',
        body: JSON.stringify({ jam_masuk: jamMasuk, jam_pulang: jamPulang }),
      });
      setMsg({ type: 'success', text: res.message });
      loadData();
    } catch (err: any) {
      setMsg({ type: 'danger', text: err.message });
    }
  };

  return (
    <AppShell title="Jam Kerja" allowedRoles={['siswa']}>
      {() => (
        <div>
          {msg && <div className={`alert alert-${msg.type}`} style={{ marginBottom: '16px' }}><span>{msg.text}</span></div>}

          <div
            className="card mb-3"
            style={{ background: 'linear-gradient(135deg, var(--primary), var(--primary-light))', color: '#fff', border: 'none' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '12px', background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
                <i className="fas fa-clock" />
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', opacity: 0.85 }}>Jadwal Jam Kerja Aktif</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>
                  {info?.active
                    ? `${formatJam(info.active.jam_masuk)} — ${formatJam(info.active.jam_pulang)} WIB`
                    : 'Belum Ada Jadwal Disetujui'}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title"><i className="fas fa-edit" style={{ marginRight: '8px', color: 'var(--primary)' }} />Ajukan Jam Kerja</h3>
              </div>
              {info?.hasPending ? (
                <div className="alert alert-warning">
                  <span>Pengajuan jam kerja Anda sedang menunggu validasi Admin/Pembimbing.</span>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="form-group">
                      <label>Jam Masuk</label>
                      <input type="time" required className="form-control" value={jamMasuk} onChange={(e) => setJamMasuk(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label>Jam Pulang</label>
                      <input type="time" required className="form-control" value={jamPulang} onChange={(e) => setJamPulang(e.target.value)} />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary w-full">
                    <i className="fas fa-paper-plane" /> Kirim Pengajuan
                  </button>
                </form>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title"><i className="fas fa-history" style={{ marginRight: '8px', color: 'var(--primary)' }} />Riwayat Pengajuan</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {(info?.data || []).map((r: any) => (
                  <div key={r.id} style={{ padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{formatJam(r.jam_masuk)} — {formatJam(r.jam_pulang)}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{formatTanggalID(r.created_at)}</div>
                      {r.catatan_admin && <div style={{ fontSize: '0.78rem', color: 'var(--warning-dark)' }}>Catatan: {r.catatan_admin}</div>}
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
