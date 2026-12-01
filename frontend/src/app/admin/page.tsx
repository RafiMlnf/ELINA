'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatJam, formatTanggalID } from '@/lib/api';

declare global {
  interface Window {
    L: any;
    Chart: any;
  }
}

export default function AdminDashboardPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<any>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/admin/dashboard?month=${month}`)
      .then((res) => setData(res))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [month]);

  // Render Chart.js Attendance Chart
  useEffect(() => {
    if (!data?.dailyAttendance || !chartCanvasRef.current || typeof window === 'undefined' || !window.Chart) {
      return;
    }
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }
    const labels = data.dailyAttendance.map((d: any) => d.tanggal.slice(8, 10) + '/' + d.tanggal.slice(5, 7));
    const hadir = data.dailyAttendance.map((d: any) => d.hadir);
    const tidakHadir = data.dailyAttendance.map((d: any) => d.izin + d.sakit + d.alpha);

    const ctx = chartCanvasRef.current.getContext('2d');
    chartInstanceRef.current = new window.Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Hadir',
            data: hadir,
            borderColor: '#00b84c',
            backgroundColor: 'rgba(0, 184, 76, 0.12)',
            tension: 0.35,
            fill: true,
            borderWidth: 2.5,
          },
          {
            label: 'Tidak Hadir (Izin/Sakit/Alpha)',
            data: tidakHadir,
            borderColor: '#e61919',
            backgroundColor: 'rgba(230, 25, 25, 0.08)',
            tension: 0.35,
            fill: true,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top' } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    });
  }, [data]);

  // Render Leaflet Map
  useEffect(() => {
    if (!data?.penempatanMap || !mapRef.current || typeof window === 'undefined' || !window.L) {
      return;
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }
    const L = window.L;
    const locs = data.penempatanMap;
    const center = locs.length ? [Number(locs[0].latitude), Number(locs[0].longitude)] : [-7.2162, 107.9015];
    const map = L.map(mapRef.current).setView(center, 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const bounds: any[] = [];
    locs.forEach((loc: any) => {
      const lat = Number(loc.latitude);
      const lng = Number(loc.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;
      bounds.push([lat, lng]);
      L.marker([lat, lng])
        .addTo(map)
        .bindPopup(
          `<strong>${loc.nama_perusahaan}</strong><br/>${loc.alamat}<br/><b>${loc.jumlah_siswa} siswa</b> • Radius ${loc.radius_meter}m`
        );
      L.circle([lat, lng], {
        radius: Number(loc.radius_meter) || 100,
        color: '#1c398e',
        fillColor: '#1c398e',
        fillOpacity: 0.15,
      }).addTo(map);
    });
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [30, 30] });
    }
    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [data]);

  return (
    <AppShell title="Dashboard" allowedRoles={['admin', 'pembimbing']}>
      {() => (
        <div>
          {/* Pending Alert Banners */}
          {data?.stats?.pengajuan_pending > 0 && (
            <div className="alert alert-warning" style={{ marginBottom: '16px', justifyContent: 'space-between' }}>
              <span>
                <i className="fas fa-file-signature" style={{ marginRight: '8px' }} />
                Ada <strong>{data.stats.pengajuan_pending}</strong> pengajuan PKL menunggu verifikasi.
              </span>
              <Link href="/admin/pengajuan" className="btn btn-sm btn-primary">
                Tinjau Sekarang
              </Link>
            </div>
          )}
          {data?.stats?.jam_kerja_pending > 0 && (
            <div className="alert alert-info" style={{ marginBottom: '16px', justifyContent: 'space-between' }}>
              <span>
                <i className="fas fa-clock" style={{ marginRight: '8px' }} />
                Ada <strong>{data.stats.jam_kerja_pending}</strong> pengajuan jam kerja menunggu validasi.
              </span>
              <Link href="/admin/jam-kerja" className="btn btn-sm btn-primary">
                Validasi
              </Link>
            </div>
          )}

          {/* 4 Stat Cards (Exact PHP classes) */}
          <div className="stats-grid">
            <div className="stat-card primary animate-item">
              <div className="stat-card-body">
                <div className="stat-info">
                  <h3>Total Siswa</h3>
                  <div className="stat-value">{data?.stats?.total_siswa ?? '-'}</div>
                </div>
                <div className="stat-icon">
                  <i className="fas fa-user-graduate" />
                </div>
              </div>
            </div>

            <div className="stat-card success animate-item">
              <div className="stat-card-body">
                <div className="stat-info">
                  <h3>Hadir Hari Ini</h3>
                  <div className="stat-value">{data?.stats?.hadir_hari_ini ?? '-'}</div>
                </div>
                <div className="stat-icon">
                  <i className="fas fa-clipboard-check" />
                </div>
              </div>
            </div>

            <div className="stat-card warning animate-item">
              <div className="stat-card-body">
                <div className="stat-info">
                  <h3>Jurnal Pending</h3>
                  <div className="stat-value">{data?.stats?.jurnal_pending ?? '-'}</div>
                </div>
                <div className="stat-icon">
                  <i className="fas fa-clock" />
                </div>
              </div>
            </div>

            <div className="stat-card info animate-item">
              <div className="stat-card-body">
                <div className="stat-info">
                  <h3>Lokasi PKL</h3>
                  <div className="stat-value">{data?.stats?.total_penempatan ?? '-'}</div>
                </div>
                <div className="stat-icon">
                  <i className="fas fa-building" />
                </div>
              </div>
            </div>
          </div>

          {/* Statistik Kehadiran (Chart.js) */}
          <div className="card mb-3 animate-item">
            <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 className="card-title">
                  <i className="fas fa-chart-area" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Statistik Kehadiran
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                  Overview kehadiran siswa bulan {month}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="form-control"
                  style={{ width: 'auto', padding: '6px 12px', fontSize: '0.8rem' }}
                />
              </div>
            </div>
            <div style={{ width: '100%', height: '320px', padding: '12px' }}>
              {loading ? (
                <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: '100px' }}>Memuat grafik...</p>
              ) : (
                <canvas ref={chartCanvasRef} />
              )}
            </div>
          </div>

          {/* Peta Lokasi PKL (Leaflet) */}
          <div className="card mb-3 animate-item">
            <div className="card-header">
              <h3 className="card-title">
                <i className="fas fa-map-marked-alt" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                Peta Lokasi PKL
              </h3>
              <Link href="/admin/penempatan" className="btn btn-outline btn-sm">
                Kelola Penempatan
              </Link>
            </div>
            <div ref={mapRef} id="adminMap" style={{ height: '380px', borderRadius: 'var(--radius-sm)', zIndex: 1 }} />
          </div>

          {/* Recent Presensi & Jurnal */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card animate-item">
              <div className="card-header">
                <h3 className="card-title">
                  <i className="fas fa-clipboard-check" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Presensi Terbaru
                </h3>
                <Link href="/admin/presensi" className="btn btn-outline btn-sm">
                  Semua
                </Link>
              </div>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Siswa</th>
                      <th>Tanggal</th>
                      <th>Jam</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.recentPresensi || []).map((r: any) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.nama_lengkap}</strong>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.kelas}</div>
                        </td>
                        <td>{formatTanggalID(r.tanggal)}</td>
                        <td>{formatJam(r.jam_masuk)} - {formatJam(r.jam_keluar)}</td>
                        <td><StatusBadge status={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card animate-item">
              <div className="card-header">
                <h3 className="card-title">
                  <i className="fas fa-book" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Jurnal Terbaru
                </h3>
                <Link href="/admin/jurnal" className="btn btn-outline btn-sm">
                  Semua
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
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-heading)' }}>
                        {j.judul_kegiatan}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        {j.nama_lengkap} ({j.kelas}) • {formatTanggalID(j.tanggal)}
                      </div>
                    </div>
                    <StatusBadge status={j.status} />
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
