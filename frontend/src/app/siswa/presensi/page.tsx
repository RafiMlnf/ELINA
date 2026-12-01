'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatJam, formatTanggalID } from '@/lib/api';

declare global {
  interface Window {
    L: any;
  }
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function SiswaPresensiPage() {
  const [info, setInfo] = useState<any>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);
  const [leaveModal, setLeaveModal] = useState<'izin' | 'sakit' | null>(null);
  const [keterangan, setKeterangan] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);

  const loadData = async () => {
    const res = await apiFetch('/siswa/presensi');
    setInfo(res);
  };

  useEffect(() => {
    loadData().catch(console.error);
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setGpsError('');
        },
        (err) => setGpsError('Gagal mendeteksi GPS: ' + err.message),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    } else {
      setGpsError('Browser tidak mendukung Geolocation.');
    }
  }, []);

  // Init Leaflet Map
  useEffect(() => {
    if (!info?.penempatan || !mapRef.current || typeof window === 'undefined' || !window.L) return;
    if (mapInstRef.current) return;
    const L = window.L;
    const p = info.penempatan;
    const map = L.map(mapRef.current).setView([p.latitude, p.longitude], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    L.marker([p.latitude, p.longitude]).addTo(map).bindPopup(`<strong>${p.nama_perusahaan}</strong>`);
    L.circle([p.latitude, p.longitude], {
      radius: p.radius_meter,
      color: '#1c398e',
      fillColor: '#1c398e',
      fillOpacity: 0.15,
    }).addTo(map);
    mapInstRef.current = map;

    return () => {
      if (mapInstRef.current) {
        mapInstRef.current.remove();
        mapInstRef.current = null;
        userMarkerRef.current = null;
      }
    };
  }, [info]);

  // Update user GPS marker on Leaflet map
  useEffect(() => {
    if (!coords || !mapInstRef.current || typeof window === 'undefined' || !window.L) return;
    const L = window.L;
    if (!userMarkerRef.current) {
      userMarkerRef.current = L.circleMarker([coords.lat, coords.lng], {
        radius: 8,
        color: '#00b84c',
        fillColor: '#00b84c',
        fillOpacity: 0.9,
      })
        .addTo(mapInstRef.current)
        .bindPopup('Lokasi Anda Saat Ini');
    } else {
      userMarkerRef.current.setLatLng([coords.lat, coords.lng]);
    }
  }, [coords]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true);
      setCapturedPhoto(null);
    } catch (err: any) {
      setMsg({ type: 'danger', text: 'Gagal membuka kamera: ' + err.message });
    }
  };

  const captureSelfie = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
    setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.8));
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setCameraOn(false);
  };

  const handlePresensi = async (action: 'checkin' | 'checkout') => {
    if (!coords || !capturedPhoto) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await apiFetch('/siswa/presensi', {
        method: 'POST',
        body: JSON.stringify({ action, latitude: coords.lat, longitude: coords.lng, foto: capturedPhoto }),
      });
      setMsg({ type: 'success', text: res.message });
      setCapturedPhoto(null);
      loadData();
    } catch (err: any) {
      setMsg({ type: 'danger', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveModal) return;
    setSubmitting(true);
    try {
      const res = await apiFetch('/siswa/presensi', {
        method: 'POST',
        body: JSON.stringify({ action: leaveModal, keterangan }),
      });
      setMsg({ type: 'success', text: res.message });
      setLeaveModal(null);
      setKeterangan('');
      loadData();
    } catch (err: any) {
      setMsg({ type: 'danger', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const distance =
    coords && info?.penempatan
      ? Math.round(haversine(coords.lat, coords.lng, info.penempatan.latitude, info.penempatan.longitude))
      : null;
  const inRadius = distance !== null && info?.penempatan ? distance <= info.penempatan.radius_meter : false;

  return (
    <AppShell title="Presensi" allowedRoles={['siswa']}>
      {() => (
        <div>
          {info && !info.alamat_kost_filled && (
            <div className="alert alert-danger" style={{ marginBottom: '16px', justifyContent: 'space-between' }}>
              <span>Harap lengkapi Alamat Kost/Tempat Tinggal di menu Profil terlebih dahulu.</span>
              <Link href="/siswa/profil" className="btn btn-primary btn-sm">Lengkapi Profil</Link>
            </div>
          )}

          {msg && (
            <div className={`alert alert-${msg.type}`} style={{ marginBottom: '16px' }}>
              <span>{msg.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <i className="fas fa-map-marker-alt" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Lokasi & Kamera Selfie
                </h3>
                {distance !== null && (
                  <span className={`badge ${inRadius ? 'badge-success' : 'badge-danger'}`}>
                    {distance}m / maks {info?.penempatan?.radius_meter}m
                  </span>
                )}
              </div>

              {gpsError && (
                <div className="alert alert-warning" style={{ marginBottom: '12px' }}>
                  <span><i className="fas fa-exclamation-triangle" /> {gpsError}</span>
                </div>
              )}

              <div ref={mapRef} style={{ height: '220px', borderRadius: 'var(--radius-sm)', marginBottom: '14px', zIndex: 1 }} />

              <div style={{ borderRadius: 'var(--radius-sm)', overflow: 'hidden', background: '#0f172a', aspectRatio: '16/10', marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', display: cameraOn ? 'block' : 'none' }}
                />
                {capturedPhoto && <img src={capturedPhoto} alt="Selfie" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                {!cameraOn && !capturedPhoto && (
                  <div style={{ textAlign: 'center', color: '#94a3b8', padding: '16px' }}>
                    <i className="fas fa-camera" style={{ fontSize: '2rem', marginBottom: '8px' }} />
                    <div style={{ fontSize: '0.82rem' }}>Klik Buka Kamera untuk mengambil selfie</div>
                  </div>
                )}
                <canvas ref={canvasRef} style={{ display: 'none' }} />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                {!cameraOn ? (
                  <button type="button" onClick={startCamera} className="btn btn-outline w-full">
                    <i className="fas fa-camera" /> {capturedPhoto ? 'Ulangi Foto' : 'Buka Kamera'}
                  </button>
                ) : (
                  <button type="button" onClick={captureSelfie} className="btn btn-primary w-full">
                    <i className="fas fa-circle" /> Ambil Foto Selfie
                  </button>
                )}
              </div>

              {!info?.todayPresensi ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <button
                    disabled={submitting || !capturedPhoto || !inRadius}
                    onClick={() => handlePresensi('checkin')}
                    className="btn btn-success w-full"
                  >
                    <i className="fas fa-sign-in-alt" /> Absen Masuk
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setLeaveModal('izin')} className="btn btn-outline btn-sm">
                      <i className="fas fa-envelope" /> Ajukan Izin
                    </button>
                    <button type="button" onClick={() => setLeaveModal('sakit')} className="btn btn-outline btn-sm">
                      <i className="fas fa-notes-medical" /> Ajukan Sakit
                    </button>
                  </div>
                </div>
              ) : info.todayPresensi.status === 'hadir' && !info.todayPresensi.jam_keluar ? (
                <button
                  disabled={submitting || !capturedPhoto || !inRadius}
                  onClick={() => handlePresensi('checkout')}
                  className="btn btn-primary w-full"
                >
                  <i className="fas fa-sign-out-alt" /> Absen Pulang
                </button>
              ) : (
                <div className="alert alert-success">
                  <span>Presensi hari ini selesai ({info.todayPresensi.status.toUpperCase()}).</span>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <i className="fas fa-history" style={{ marginRight: '8px', color: 'var(--primary)' }} />
                  Riwayat Presensi (30 Hari)
                </h3>
              </div>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Masuk</th>
                      <th>Pulang</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(info?.history || []).map((h: any) => (
                      <tr key={h.id}>
                        <td>{formatTanggalID(h.tanggal)}</td>
                        <td>{formatJam(h.jam_masuk)}</td>
                        <td>{formatJam(h.jam_keluar)}</td>
                        <td><StatusBadge status={h.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {leaveModal && (
            <div className="modal-overlay active">
              <div className="modal">
                <div className="modal-header">
                  <h3 style={{ textTransform: 'capitalize' }}>Ajukan {leaveModal}</h3>
                  <button className="modal-close" onClick={() => setLeaveModal(null)}>&times;</button>
                </div>
                <div className="modal-body">
                  <form onSubmit={handleLeave}>
                    <div className="form-group">
                      <label>Alasan / Keterangan</label>
                      <textarea required rows={3} className="form-control" value={keterangan} onChange={(e) => setKeterangan(e.target.value)} />
                    </div>
                    <button type="submit" disabled={submitting} className="btn btn-primary w-full">
                      Kirim Pengajuan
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
