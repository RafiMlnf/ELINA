'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch, getFotoUrl } from '@/lib/api';

export default function SiswaKartuPKLPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/siswa/kartu-pkl').then((r) => setData(r.data)).catch(console.error);
  }, []);

  const fotoUrl = getFotoUrl(data?.foto, 'profil');

  return (
    <AppShell title="Kartu Tanda PKL" allowedRoles={['siswa']}>
      {() => (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', padding: '12px 0' }}>
          <div style={{ width: '340px', background: 'var(--bg-card)', borderRadius: '20px', overflow: 'hidden', border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)' }}>
            <div style={{ background: 'linear-gradient(135deg, #1c398e, #2e4faf, #06b6d4)', padding: '24px 20px 36px', textAlign: 'center', color: '#fff' }}>
              <img src="/img/logo2.png" alt="ELINA" style={{ width: '48px', height: '48px', objectFit: 'contain', margin: '0 auto 8px' }} />
              <div style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.1em' }}>SMKN 2 GARUT</div>
              <div style={{ fontSize: '0.72rem', opacity: 0.9 }}>Kartu Tanda Peserta Prakerin (PKL)</div>
            </div>
            <div style={{ padding: '0 22px 24px', marginTop: '-36px', textAlign: 'center' }}>
              {fotoUrl ? (
                <img src={fotoUrl} alt={data?.nama_lengkap} style={{ width: '92px', height: '92px', borderRadius: '50%', objectFit: 'cover', margin: '0 auto', border: '4px solid var(--bg-card)' }} />
              ) : (
                <div style={{ width: '92px', height: '92px', borderRadius: '50%', background: '#1c398e', color: '#fff', fontSize: '2rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', border: '4px solid var(--bg-card)' }}>
                  {(data?.nama_lengkap || 'S').charAt(0).toUpperCase()}
                </div>
              )}
              <h2 style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-heading)', marginTop: '10px' }}>
                {data?.nama_lengkap || '-'}
              </h2>
              <span className="badge badge-primary" style={{ marginTop: '6px' }}>NISN: {data?.nisn || '-'}</span>
              <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--border)', textAlign: 'left', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Jurusan</span>
                  <strong>{data?.jurusan || 'Elektronika Industri'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Kelas</span>
                  <strong>{data?.kelas || '-'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Penempatan</span>
                  <strong style={{ textAlign: 'right' }}>{data?.nama_perusahaan || 'Belum ditempatkan'}</strong>
                </div>
              </div>
            </div>
          </div>

          <button onClick={() => window.print()} className="btn btn-primary">
            <i className="fas fa-print" /> Cetak / Unduh Kartu PKL
          </button>
        </div>
      )}
    </AppShell>
  );
}
