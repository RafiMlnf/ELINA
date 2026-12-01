'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatJam, formatTanggalID } from '@/lib/api';

export default function SiswaDashboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/siswa/dashboard').then(setData).catch(console.error);
  }, []);

  const isPindad = (data?.siswa?.nama_perusahaan || '').toLowerCase().includes('pindad');

  return (
    <AppShell title="Dashboard" allowedRoles={['siswa']}>
      {(user) => (
        <div>
          {/* Unread Notifications */}
          {data?.unreadNotifs?.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              {data.unreadNotifs.map((n: any) => (
                <Link
                  key={n.id}
                  href={n.link || '/siswa'}
                  className="alert alert-info"
                  style={{ textDecoration: 'none' }}
                >
                  <span>
                    <i className="fas fa-bell" style={{ marginRight: '8px' }} />
                    {n.pesan}
                  </span>
                </Link>
              ))}
            </div>
          )}

          {/* Greeting Header (Exact PHP .dash-header) */}
          <div className="dash-header animate-item">
            <div className="dash-header-left">
              <h2>Halo, {user.nama_lengkap}!</h2>
              <p>
                {data?.siswa?.kelas || '-'} • NISN {data?.siswa?.nisn || '-'}
              </p>
            </div>
            <div>
              {data?.siswa?.nama_perusahaan ? (
                <span className="placement-badge ok">
                  {isPindad ? (
                    <img src="/img/logoperusahaan/pindad.png" alt="Pindad" style={{ width: '20px', height: '20px', objectFit: 'contain' }} />
                  ) : (
                    <i className="fas fa-building" />
                  )}
                  {data.siswa.nama_perusahaan}
                </span>
              ) : (
                <Link href="/siswa/pengajuan" className="placement-badge warn" style={{ textDecoration: 'none' }}>
                  <i className="fas fa-exclamation-triangle" /> Belum ada penempatan — Ajukan PKL
                </Link>
              )}
            </div>
          </div>

          {/* 4-Column Combined Stat Card (Exact PHP .stat-table-card) */}
          <div className="stat-table-card animate-item">
            <div className="st-item c-blue">
              <div className="st-icon">
                <i className="fas fa-fingerprint" />
              </div>
              <div>
                <div className="st-val" style={{ fontSize: '1.1rem' }}>
                  {data?.todayPresensi ? <StatusBadge status={data.todayPresensi.status} /> : 'Belum'}
                </div>
                <div className="st-label">Absen Hari Ini</div>
              </div>
            </div>

            <div className="st-item c-green">
              <div className="st-icon">
                <i className="fas fa-calendar-check" />
              </div>
              <div>
                <div className="st-val">{data?.hadirBulanIni ?? 0}</div>
                <div className="st-label">Hadir Bulan Ini</div>
              </div>
            </div>

            <div className="st-item c-indigo">
              <div className="st-icon">
                <i className="fas fa-book-open" />
              </div>
              <div>
                <div className="st-val">{data?.totalJurnal ?? 0}</div>
                <div className="st-label">Total Jurnal</div>
              </div>
            </div>

            <div className="st-item c-yellow">
              <div className="st-icon">
                <i className="fas fa-clock" />
              </div>
              <div>
                <div className="st-val st-jam" style={{ fontSize: '1.15rem' }}>
                  {data?.activeJamKerja ? formatJam(data.activeJamKerja.jam_masuk) : '-'}
                </div>
                <div className="st-label">Jam Masuk</div>
              </div>
            </div>
          </div>

          {/* 2 Quick Action Cards (Exact PHP .actions-row / .qa-card) */}
          <div className="actions-row animate-item">
            <Link href="/siswa/presensi" className="qa-card">
              <div className="qa-icon">
                <i className="fas fa-map-marker-alt" />
              </div>
              <div>
                <div className="qa-title">Presensi Harian</div>
                <div className="qa-desc">Check-in & Check-out berbasis GPS + Selfie</div>
              </div>
            </Link>

            <Link href="/siswa/jurnal" className="qa-card">
              <div className="qa-icon">
                <i className="fas fa-pen-nib" />
              </div>
              <div>
                <div className="qa-title">Tulis Jurnal</div>
                <div className="qa-desc">Catat aktivitas harian & dokumentasi PKL</div>
              </div>
            </Link>
          </div>

          {/* Bottom 2-Col Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card animate-item">
              <div className="card-header">
                <h3 className="card-title">
                  <i className="fas fa-book-open" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Jurnal Terbaru
                </h3>
                <Link href="/siswa/jurnal" className="btn btn-outline btn-sm">
                  Lihat Semua
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {(data?.recentJurnal || []).map((j: any) => (
                  <div
                    key={j.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-heading)' }}>
                        {j.judul_kegiatan}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {formatTanggalID(j.tanggal)}
                      </div>
                    </div>
                    <StatusBadge status={j.status} />
                  </div>
                ))}
                {!data?.recentJurnal?.length && (
                  <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px', fontSize: '0.85rem' }}>
                    Belum ada jurnal kegiatan.
                  </p>
                )}
              </div>
            </div>

            <div className="card animate-item">
              <div className="card-header">
                <h3 className="card-title">
                  <i className="fas fa-info-circle" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Info & Progres PKL
                </h3>
                <Link href="/siswa/kartu-pkl" className="btn btn-outline btn-sm">
                  <i className="fas fa-id-card" /> Kartu PKL
                </Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.86rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Tempat PKL</span>
                  <strong>{data?.siswa?.nama_perusahaan || '-'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Pembimbing</span>
                  <strong>{data?.siswa?.nama_pembimbing || '-'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Periode</span>
                  <strong>
                    {formatTanggalID(data?.siswa?.tanggal_mulai)} — {formatTanggalID(data?.siswa?.tanggal_selesai)}
                  </strong>
                </div>

                <div style={{ marginTop: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: 600 }}>Progres PKL</span>
                    <strong style={{ color: 'var(--primary)' }}>
                      {data?.pklProgress?.percent ?? 0}%
                      {data?.pklProgress?.daysLeft !== null ? ` (${data.pklProgress.daysLeft} hari tersisa)` : ''}
                    </strong>
                  </div>
                  <div style={{ width: '100%', height: '10px', borderRadius: '999px', background: 'var(--border)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${data?.pklProgress?.percent ?? 0}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, var(--primary), var(--accent))',
                        borderRadius: '999px',
                        transition: 'width 0.5s ease',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
