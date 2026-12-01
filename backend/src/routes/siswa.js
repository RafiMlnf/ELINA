const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');
const { createUploader } = require('../middleware/upload');
const {
  UPLOADS_ROOT,
  verifyPassword,
  hashPassword,
  haversineDistance,
  saveBase64Image,
  markNotifikasiRead,
  getTodayWIB,
  getNowTimeWIB,
} = require('../utils/helpers');

const router = express.Router();
const allowSiswa = requireRole('siswa');

const uploadJurnal = createUploader('jurnal');
const uploadPengajuan = createUploader('pengajuan');
const uploadProfil = createUploader('profil');

// Helper: get siswa row for logged-in user
async function getSiswaProfile(userId) {
  const { rows } = await db.query(
    `SELECT s.*, u.username, u.nama_lengkap, u.email, u.foto,
            p.nama_perusahaan, p.alamat AS alamat_perusahaan, p.latitude AS p_lat, p.longitude AS p_lng,
            p.radius_meter, p.kontak_perusahaan, p.tanggal_mulai, p.tanggal_selesai, p.is_active AS p_active,
            g.nama_lengkap AS nama_pembimbing, g.email AS email_pembimbing
     FROM siswa s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN penempatan p ON p.id = s.penempatan_id AND p.is_active = TRUE
     LEFT JOIN users g ON g.id = s.pembimbing_id
     WHERE s.user_id = $1 LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

// ==========================================
// 1. DASHBOARD SISWA
// ==========================================
router.get('/dashboard', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) {
      return res.status(404).json({ success: false, message: 'Profil siswa tidak ditemukan.' });
    }

    const today = getTodayWIB();
    const monthStart = `${today.slice(0, 7)}-01`;

    const [todayPresensi, monthCount, totalJurnal, recentJurnal, activeJam, unreadNotifs] =
      await Promise.all([
        db.query('SELECT * FROM presensi WHERE siswa_id = $1 AND tanggal = $2 LIMIT 1', [siswa.id, today]),
        db.query(
          `SELECT COUNT(*)::int AS cnt FROM presensi
           WHERE siswa_id = $1 AND status = 'hadir'
             AND tanggal >= $2::date AND tanggal < ($2::date + INTERVAL '1 month')`,
          [siswa.id, monthStart]
        ),
        db.query('SELECT COUNT(*)::int AS cnt FROM jurnal WHERE siswa_id = $1', [siswa.id]),
        db.query(
          'SELECT * FROM jurnal WHERE siswa_id = $1 ORDER BY tanggal DESC, created_at DESC LIMIT 5',
          [siswa.id]
        ),
        db.query(
          `SELECT * FROM pengajuan_jam_kerja
           WHERE siswa_id = $1 AND status = 'disetujui'
           ORDER BY created_at DESC LIMIT 1`,
          [siswa.id]
        ),
        db.query(
          `SELECT * FROM notifikasi
           WHERE user_id = $1 AND is_read = FALSE
           ORDER BY created_at DESC LIMIT 5`,
          [req.user.id]
        ),
      ]);

    // Calculate PKL progress
    let pklProgress = { percent: 0, daysLeft: null, totalDays: null };
    if (siswa.tanggal_mulai && siswa.tanggal_selesai) {
      const start = new Date(siswa.tanggal_mulai);
      const end = new Date(siswa.tanggal_selesai);
      const now = new Date(today);
      const totalDays = Math.max(1, Math.round((end - start) / 86400000));
      if (now <= start) {
        pklProgress = { percent: 0, daysLeft: totalDays, totalDays };
      } else if (now >= end) {
        pklProgress = { percent: 100, daysLeft: 0, totalDays };
      } else {
        const elapsed = Math.round((now - start) / 86400000);
        pklProgress = {
          percent: Math.min(100, Math.round((elapsed / totalDays) * 100)),
          daysLeft: Math.max(0, Math.round((end - now) / 86400000)),
          totalDays,
        };
      }
    }

    return res.json({
      success: true,
      siswa,
      todayPresensi: todayPresensi.rows[0] || null,
      hadirBulanIni: monthCount.rows[0].cnt,
      totalJurnal: totalJurnal.rows[0].cnt,
      recentJurnal: recentJurnal.rows,
      activeJamKerja: activeJam.rows[0] || null,
      unreadNotifs: unreadNotifs.rows,
      pklProgress,
    });
  } catch (err) {
    console.error('Siswa dashboard error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat dashboard siswa.' });
  }
});

// ==========================================
// 2. PRESENSI GPS + SELFIE
// ==========================================
router.get('/presensi', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) {
      return res.status(404).json({ success: false, message: 'Profil siswa tidak ditemukan.' });
    }
    const today = getTodayWIB();
    const [todayRes, historyRes, jamRes] = await Promise.all([
      db.query('SELECT * FROM presensi WHERE siswa_id = $1 AND tanggal = $2 LIMIT 1', [siswa.id, today]),
      db.query(
        'SELECT * FROM presensi WHERE siswa_id = $1 ORDER BY tanggal DESC, created_at DESC LIMIT 30',
        [siswa.id]
      ),
      db.query(
        `SELECT * FROM pengajuan_jam_kerja
         WHERE siswa_id = $1 AND status = 'disetujui'
         ORDER BY created_at DESC LIMIT 1`,
        [siswa.id]
      ),
    ]);

    return res.json({
      success: true,
      alamat_kost_filled: Boolean(siswa.alamat_kost && siswa.alamat_kost.trim()),
      penempatan: siswa.penempatan_id
        ? {
            id: siswa.penempatan_id,
            nama_perusahaan: siswa.nama_perusahaan,
            alamat: siswa.alamat_perusahaan,
            latitude: Number(siswa.p_lat),
            longitude: Number(siswa.p_lng),
            radius_meter: Number(siswa.radius_meter),
          }
        : null,
      activeJamKerja: jamRes.rows[0] || null,
      todayPresensi: todayRes.rows[0] || null,
      history: historyRes.rows,
    });
  } catch (err) {
    console.error('Get siswa presensi error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat data presensi.' });
  }
});

router.post('/presensi', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) {
      return res.status(404).json({ success: false, message: 'Profil siswa tidak ditemukan.' });
    }
    if (!siswa.alamat_kost || !siswa.alamat_kost.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Harap lengkapi Alamat Kost/Tempat Tinggal di menu Profil terlebih dahulu.',
      });
    }
    if (!siswa.penempatan_id) {
      return res.status(400).json({ success: false, message: 'Anda belum memiliki lokasi penempatan PKL aktif.' });
    }

    const { action, latitude, longitude, foto, keterangan = '' } = req.body;
    const today = getTodayWIB();
    const nowTime = getNowTimeWIB();
    const stamp = today.replace(/-/g, '') + '_' + nowTime.replace(/:/g, '');

    const todayRes = await db.query(
      'SELECT * FROM presensi WHERE siswa_id = $1 AND tanggal = $2 LIMIT 1',
      [siswa.id, today]
    );
    const existing = todayRes.rows[0];

    if (action === 'izin' || action === 'sakit') {
      if (existing) {
        return res.status(400).json({ success: false, message: 'Anda sudah melakukan presensi hari ini.' });
      }
      const { rows } = await db.query(
        `INSERT INTO presensi (siswa_id, tanggal, status, keterangan)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [siswa.id, today, action, String(keterangan).trim()]
      );
      return res.json({
        success: true,
        message: `Pengajuan ${action} berhasil dicatat.`,
        data: rows[0],
      });
    }

    if (action === 'checkin') {
      if (existing) {
        return res.status(400).json({ success: false, message: 'Anda sudah melakukan absen masuk hari ini.' });
      }
      const jamRes = await db.query(
        `SELECT id FROM pengajuan_jam_kerja WHERE siswa_id = $1 AND status = 'disetujui' LIMIT 1`,
        [siswa.id]
      );
      if (!jamRes.rows[0]) {
        return res.status(400).json({
          success: false,
          message: 'Anda harus memiliki Jam Kerja yang disetujui terlebih dahulu sebelum presensi.',
        });
      }
      if (latitude === undefined || longitude === undefined) {
        return res.status(400).json({ success: false, message: 'Koordinat GPS tidak terdeteksi.' });
      }
      if (!foto) {
        return res.status(400).json({ success: false, message: 'Foto selfie wajib diambil.' });
      }

      const distance = haversineDistance(
        Number(latitude),
        Number(longitude),
        Number(siswa.p_lat),
        Number(siswa.p_lng)
      );
      if (distance > Number(siswa.radius_meter)) {
        return res.status(400).json({
          success: false,
          message: `Anda berada di luar radius (${Math.round(distance)}m dari maks ${siswa.radius_meter}m).`,
        });
      }

      const fotoPath = saveBase64Image(foto, 'presensi', `${stamp}_${siswa.id}_masuk.jpg`);
      const { rows } = await db.query(
        `INSERT INTO presensi
         (siswa_id, tanggal, jam_masuk, lat_masuk, lng_masuk, jarak_masuk, status, foto_masuk)
         VALUES ($1, $2, $3, $4, $5, $6, 'hadir', $7) RETURNING *`,
        [siswa.id, today, nowTime, Number(latitude), Number(longitude), Number(distance.toFixed(2)), fotoPath]
      );
      return res.json({ success: true, message: 'Absen masuk berhasil dicatat!', data: rows[0] });
    }

    if (action === 'checkout') {
      if (!existing || existing.status !== 'hadir') {
        return res.status(400).json({ success: false, message: 'Anda belum melakukan absen masuk hari ini.' });
      }
      if (existing.jam_keluar) {
        return res.status(400).json({ success: false, message: 'Anda sudah melakukan absen pulang hari ini.' });
      }
      if (latitude === undefined || longitude === undefined) {
        return res.status(400).json({ success: false, message: 'Koordinat GPS tidak terdeteksi.' });
      }
      if (!foto) {
        return res.status(400).json({ success: false, message: 'Foto selfie wajib diambil.' });
      }

      const distance = haversineDistance(
        Number(latitude),
        Number(longitude),
        Number(siswa.p_lat),
        Number(siswa.p_lng)
      );
      if (distance > Number(siswa.radius_meter)) {
        return res.status(400).json({
          success: false,
          message: `Anda berada di luar radius (${Math.round(distance)}m dari maks ${siswa.radius_meter}m).`,
        });
      }

      const fotoPath = saveBase64Image(foto, 'presensi', `${stamp}_${siswa.id}_keluar.jpg`);
      const { rows } = await db.query(
        `UPDATE presensi
         SET jam_keluar = $1, lat_keluar = $2, lng_keluar = $3, jarak_keluar = $4, foto_keluar = $5
         WHERE id = $6 RETURNING *`,
        [nowTime, Number(latitude), Number(longitude), Number(distance.toFixed(2)), fotoPath, existing.id]
      );
      return res.json({ success: true, message: 'Absen pulang berhasil dicatat!', data: rows[0] });
    }

    return res.status(400).json({ success: false, message: 'Aksi presensi tidak valid.' });
  } catch (err) {
    console.error('Post siswa presensi error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memproses presensi: ' + err.message });
  }
});

// ==========================================
// 3. JURNAL PKL SISWA
// ==========================================
router.get('/jurnal', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });

    const { rows } = await db.query(
      'SELECT * FROM jurnal WHERE siswa_id = $1 ORDER BY tanggal DESC, created_at DESC',
      [siswa.id]
    );
    await markNotifikasiRead(req.user.id, 'jurnal');

    return res.json({
      success: true,
      alamat_kost_filled: Boolean(siswa.alamat_kost && siswa.alamat_kost.trim()),
      data: rows,
    });
  } catch (err) {
    console.error('Get siswa jurnal error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat jurnal.' });
  }
});

const jurnalFields = uploadJurnal.fields([
  { name: 'foto_kegiatan', maxCount: 1 },
  { name: 'file_laporan', maxCount: 1 },
]);

router.post('/jurnal', allowSiswa, jurnalFields, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });

    const { tanggal, judul_kegiatan, deskripsi_kegiatan } = req.body;
    if (!tanggal || !judul_kegiatan || !deskripsi_kegiatan) {
      return res.status(400).json({ success: false, message: 'Tanggal, judul, dan deskripsi kegiatan wajib diisi.' });
    }

    // Enforce check-in for that date
    const presCheck = await db.query(
      'SELECT id FROM presensi WHERE siswa_id = $1 AND tanggal = $2 AND jam_masuk IS NOT NULL LIMIT 1',
      [siswa.id, tanggal]
    );
    if (!presCheck.rows[0]) {
      return res.status(400).json({
        success: false,
        message: 'Anda belum melakukan absen masuk pada tanggal tersebut.',
      });
    }

    // Prevent duplicate journal for same date
    const dupCheck = await db.query(
      'SELECT id FROM jurnal WHERE siswa_id = $1 AND tanggal = $2 LIMIT 1',
      [siswa.id, tanggal]
    );
    if (dupCheck.rows[0]) {
      return res.status(409).json({
        success: false,
        message: 'Jurnal untuk tanggal tersebut sudah ada. Silakan edit jurnal yang sudah ada.',
      });
    }

    const fotoFile = req.files?.foto_kegiatan?.[0];
    const lapFile = req.files?.file_laporan?.[0];
    const fotoPath = fotoFile ? `jurnal/${fotoFile.filename}` : null;
    const lapPath = lapFile ? `jurnal/${lapFile.filename}` : null;

    const { rows } = await db.query(
      `INSERT INTO jurnal (siswa_id, tanggal, judul_kegiatan, deskripsi_kegiatan, foto_kegiatan, file_laporan, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending') RETURNING *`,
      [siswa.id, tanggal, String(judul_kegiatan).trim(), String(deskripsi_kegiatan).trim(), fotoPath, lapPath]
    );
    return res.status(201).json({ success: true, message: 'Jurnal berhasil disimpan.', data: rows[0] });
  } catch (err) {
    console.error('Add jurnal error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menyimpan jurnal.' });
  }
});

router.put('/jurnal/:id', allowSiswa, jurnalFields, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });
    const id = Number(req.params.id);

    const existing = await db.query('SELECT * FROM jurnal WHERE id = $1 AND siswa_id = $2', [id, siswa.id]);
    if (!existing.rows[0]) {
      return res.status(404).json({ success: false, message: 'Jurnal tidak ditemukan.' });
    }

    const { tanggal, judul_kegiatan, deskripsi_kegiatan } = req.body;
    const fotoFile = req.files?.foto_kegiatan?.[0];
    const lapFile = req.files?.file_laporan?.[0];
    const fotoPath = fotoFile ? `jurnal/${fotoFile.filename}` : existing.rows[0].foto_kegiatan;
    const lapPath = lapFile ? `jurnal/${lapFile.filename}` : existing.rows[0].file_laporan;

    const { rows } = await db.query(
      `UPDATE jurnal
       SET tanggal = $1, judul_kegiatan = $2, deskripsi_kegiatan = $3,
           foto_kegiatan = $4, file_laporan = $5, status = 'pending'
       WHERE id = $6 AND siswa_id = $7 RETURNING *`,
      [
        tanggal || existing.rows[0].tanggal,
        String(judul_kegiatan || existing.rows[0].judul_kegiatan).trim(),
        String(deskripsi_kegiatan || existing.rows[0].deskripsi_kegiatan).trim(),
        fotoPath,
        lapPath,
        id,
        siswa.id,
      ]
    );
    return res.json({ success: true, message: 'Jurnal berhasil diperbarui.', data: rows[0] });
  } catch (err) {
    console.error('Edit jurnal error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui jurnal.' });
  }
});

router.delete('/jurnal/:id', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });
    await db.query('DELETE FROM jurnal WHERE id = $1 AND siswa_id = $2', [Number(req.params.id), siswa.id]);
    return res.json({ success: true, message: 'Jurnal berhasil dihapus.' });
  } catch (err) {
    console.error('Delete jurnal error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menghapus jurnal.' });
  }
});

// ==========================================
// 4. PENGAJUAN PKL SISWA
// ==========================================
router.get('/pengajuan', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });

    const [listRes, companiesRes] = await Promise.all([
      db.query(
        `SELECT pp.*, r.nama_lengkap AS reviewer_name
         FROM pengajuan_pkl pp
         LEFT JOIN users r ON r.id = pp.reviewed_by
         WHERE pp.siswa_id = $1
         ORDER BY pp.created_at DESC`,
        [siswa.id]
      ),
      db.query(
        `SELECT id, nama_perusahaan, alamat, latitude, longitude, kontak_perusahaan
         FROM penempatan WHERE is_active = TRUE ORDER BY nama_perusahaan ASC`
      ),
    ]);
    await markNotifikasiRead(req.user.id, 'pengajuan');

    return res.json({
      success: true,
      hasActivePlacement: Boolean(siswa.penempatan_id),
      activePlacementName: siswa.nama_perusahaan || null,
      data: listRes.rows,
      companies: companiesRes.rows,
    });
  } catch (err) {
    console.error('Get siswa pengajuan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat pengajuan PKL.' });
  }
});

const pengajuanFields = uploadPengajuan.fields([
  { name: 'surat_permohonan', maxCount: 1 },
  { name: 'surat_balasan', maxCount: 1 },
  { name: 'dokumen_pendukung', maxCount: 1 },
]);

router.post('/pengajuan', allowSiswa, pengajuanFields, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });

    const {
      nama_perusahaan,
      alamat_perusahaan,
      bidang_usaha = null,
      nama_pimpinan = null,
      no_telp_perusahaan = null,
      email_perusahaan = null,
      latitude = null,
      longitude = null,
      tanggal_mulai,
      tanggal_selesai,
    } = req.body;

    if (!nama_perusahaan || !alamat_perusahaan || !tanggal_mulai || !tanggal_selesai) {
      return res.status(400).json({
        success: false,
        message: 'Nama perusahaan, alamat, tanggal mulai, dan tanggal selesai wajib diisi.',
      });
    }

    const sp = req.files?.surat_permohonan?.[0] ? `pengajuan/${req.files.surat_permohonan[0].filename}` : null;
    const sb = req.files?.surat_balasan?.[0] ? `pengajuan/${req.files.surat_balasan[0].filename}` : null;
    const dp = req.files?.dokumen_pendukung?.[0] ? `pengajuan/${req.files.dokumen_pendukung[0].filename}` : null;

    const { rows } = await db.query(
      `INSERT INTO pengajuan_pkl
       (siswa_id, nama_perusahaan, alamat_perusahaan, bidang_usaha, nama_pimpinan, no_telp_perusahaan,
        email_perusahaan, latitude, longitude, tanggal_mulai, tanggal_selesai,
        surat_permohonan, surat_balasan, dokumen_pendukung, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'pending')
       RETURNING *`,
      [
        siswa.id,
        String(nama_perusahaan).trim(),
        String(alamat_perusahaan).trim(),
        bidang_usaha || null,
        nama_pimpinan || null,
        no_telp_perusahaan || null,
        email_perusahaan || null,
        latitude ? Number(latitude) : null,
        longitude ? Number(longitude) : null,
        tanggal_mulai,
        tanggal_selesai,
        sp,
        sb,
        dp,
      ]
    );

    return res.status(201).json({ success: true, message: 'Pengajuan PKL berhasil dikirim.', data: rows[0] });
  } catch (err) {
    console.error('Submit pengajuan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengirim pengajuan PKL.' });
  }
});

router.put('/pengajuan/:id', allowSiswa, pengajuanFields, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });
    const id = Number(req.params.id);

    const existingRes = await db.query(
      "SELECT * FROM pengajuan_pkl WHERE id = $1 AND siswa_id = $2 AND status IN ('pending', 'revisi')",
      [id, siswa.id]
    );
    const ex = existingRes.rows[0];
    if (!ex) {
      return res.status(404).json({ success: false, message: 'Pengajuan tidak ditemukan atau tidak dapat diedit.' });
    }

    const sp = req.files?.surat_permohonan?.[0]
      ? `pengajuan/${req.files.surat_permohonan[0].filename}`
      : ex.surat_permohonan;
    const sb = req.files?.surat_balasan?.[0]
      ? `pengajuan/${req.files.surat_balasan[0].filename}`
      : ex.surat_balasan;
    const dp = req.files?.dokumen_pendukung?.[0]
      ? `pengajuan/${req.files.dokumen_pendukung[0].filename}`
      : ex.dokumen_pendukung;

    const { rows } = await db.query(
      `UPDATE pengajuan_pkl
       SET nama_perusahaan = $1, alamat_perusahaan = $2, bidang_usaha = $3, nama_pimpinan = $4,
           no_telp_perusahaan = $5, email_perusahaan = $6, latitude = $7, longitude = $8,
           tanggal_mulai = $9, tanggal_selesai = $10, surat_permohonan = $11, surat_balasan = $12,
           dokumen_pendukung = $13, status = 'pending', catatan_admin = NULL
       WHERE id = $14 RETURNING *`,
      [
        req.body.nama_perusahaan || ex.nama_perusahaan,
        req.body.alamat_perusahaan || ex.alamat_perusahaan,
        req.body.bidang_usaha ?? ex.bidang_usaha,
        req.body.nama_pimpinan ?? ex.nama_pimpinan,
        req.body.no_telp_perusahaan ?? ex.no_telp_perusahaan,
        req.body.email_perusahaan ?? ex.email_perusahaan,
        req.body.latitude ? Number(req.body.latitude) : ex.latitude,
        req.body.longitude ? Number(req.body.longitude) : ex.longitude,
        req.body.tanggal_mulai || ex.tanggal_mulai,
        req.body.tanggal_selesai || ex.tanggal_selesai,
        sp,
        sb,
        dp,
        id,
      ]
    );

    return res.json({ success: true, message: 'Pengajuan PKL berhasil diperbarui.', data: rows[0] });
  } catch (err) {
    console.error('Update pengajuan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui pengajuan PKL.' });
  }
});

router.delete('/pengajuan/:id', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });
    await db.query(
      "DELETE FROM pengajuan_pkl WHERE id = $1 AND siswa_id = $2 AND status IN ('pending', 'revisi')",
      [Number(req.params.id), siswa.id]
    );
    return res.json({ success: true, message: 'Pengajuan PKL dihapus.' });
  } catch (err) {
    console.error('Delete pengajuan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menghapus pengajuan.' });
  }
});

// ==========================================
// 5. JAM KERJA SISWA
// ==========================================
router.get('/jam-kerja', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });

    const { rows } = await db.query(
      'SELECT * FROM pengajuan_jam_kerja WHERE siswa_id = $1 ORDER BY created_at DESC',
      [siswa.id]
    );
    await markNotifikasiRead(req.user.id, 'jam_kerja');

    const active = rows.find((r) => r.status === 'disetujui') || null;
    const hasPending = rows.some((r) => r.status === 'pending');

    return res.json({ success: true, active, hasPending, data: rows });
  } catch (err) {
    console.error('Get siswa jam kerja error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat jam kerja.' });
  }
});

router.post('/jam-kerja', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });

    const { jam_masuk, jam_pulang } = req.body;
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/;
    if (!timeRegex.test(String(jam_masuk || '')) || !timeRegex.test(String(jam_pulang || ''))) {
      return res.status(400).json({ success: false, message: 'Format jam masuk/pulang tidak valid (HH:MM).' });
    }

    const pending = await db.query(
      "SELECT id FROM pengajuan_jam_kerja WHERE siswa_id = $1 AND status = 'pending' LIMIT 1",
      [siswa.id]
    );
    if (pending.rows[0]) {
      return res.status(400).json({
        success: false,
        message: 'Anda masih memiliki pengajuan jam kerja yang sedang diproses.',
      });
    }

    const { rows } = await db.query(
      `INSERT INTO pengajuan_jam_kerja (siswa_id, jam_masuk, jam_pulang, status)
       VALUES ($1, $2, $3, 'pending') RETURNING *`,
      [siswa.id, jam_masuk, jam_pulang]
    );
    return res.status(201).json({ success: true, message: 'Pengajuan jam kerja berhasil dikirim.', data: rows[0] });
  } catch (err) {
    console.error('Submit jam kerja error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengirim pengajuan jam kerja.' });
  }
});

// ==========================================
// 6. PROFIL & KARTU PKL
// ==========================================
router.get('/profil', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Profil siswa tidak ditemukan.' });
    return res.json({ success: true, data: siswa });
  } catch (err) {
    console.error('Get profil error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat profil.' });
  }
});

router.put('/profil', allowSiswa, uploadProfil.single('foto'), async (req, res) => {
  const client = await db.pool.connect();
  try {
    const { nama_lengkap, email = null, no_hp = null, alamat_kost, alamat_rumah = null, cropped_foto } = req.body;
    if (!nama_lengkap || !alamat_kost || !String(alamat_kost).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nama lengkap dan alamat kost/tempat tinggal wajib diisi.',
      });
    }

    const oldUser = await client.query('SELECT foto FROM users WHERE id = $1', [req.user.id]);
    let newFoto = oldUser.rows[0]?.foto || null;

    if (cropped_foto && String(cropped_foto).startsWith('data:image/')) {
      const filename = `user_${req.user.id}_${Date.now()}.jpg`;
      saveBase64Image(cropped_foto, 'profil', filename);
      if (newFoto && !newFoto.startsWith('http')) {
        const oldPath = path.join(UPLOADS_ROOT, 'profil', path.basename(newFoto));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      newFoto = filename;
    } else if (req.file) {
      if (newFoto && !newFoto.startsWith('http')) {
        const oldPath = path.join(UPLOADS_ROOT, 'profil', path.basename(newFoto));
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      newFoto = req.file.filename;
    }

    await client.query('BEGIN');
    await client.query(
      'UPDATE users SET nama_lengkap = $1, email = $2, foto = $3 WHERE id = $4',
      [String(nama_lengkap).trim(), email ? String(email).trim() : null, newFoto, req.user.id]
    );
    await client.query(
      'UPDATE siswa SET no_hp = $1, alamat_kost = $2, alamat_rumah = $3 WHERE user_id = $4',
      [no_hp ? String(no_hp).trim() : null, String(alamat_kost).trim(), alamat_rumah, req.user.id]
    );
    await client.query('COMMIT');

    const updated = await getSiswaProfile(req.user.id);
    return res.json({ success: true, message: 'Profil berhasil diperbarui.', data: updated });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Update profil error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui profil.' });
  } finally {
    client.release();
  }
});

router.put('/profil/password', allowSiswa, async (req, res) => {
  try {
    const { current_password, new_password, confirm_password } = req.body;
    if (!current_password || !new_password) {
      return res.status(400).json({ success: false, message: 'Password lama dan baru wajib diisi.' });
    }
    if (String(new_password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password baru minimal 6 karakter.' });
    }
    if (confirm_password && new_password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Konfirmasi password tidak cocok.' });
    }

    const { rows } = await db.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    if (!rows[0] || !(await verifyPassword(String(current_password), rows[0].password))) {
      return res.status(400).json({ success: false, message: 'Password saat ini salah.' });
    }

    const hashed = await hashPassword(String(new_password));
    await db.query('UPDATE users SET password = $1 WHERE id = $2', [hashed, req.user.id]);
    return res.json({ success: true, message: 'Password berhasil diubah.' });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengubah password.' });
  }
});

router.get('/kartu-pkl', allowSiswa, async (req, res) => {
  try {
    const siswa = await getSiswaProfile(req.user.id);
    if (!siswa) return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });
    return res.json({ success: true, data: siswa });
  } catch (err) {
    console.error('Get kartu pkl error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat kartu PKL.' });
  }
});

module.exports = router;
