const express = require('express');
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');
const { hashPassword, addNotifikasi, getTodayWIB } = require('../utils/helpers');

const router = express.Router();

// All routes here require admin or pembimbing (except guru management which is admin-only)
const allowStaff = requireRole('admin', 'pembimbing');
const allowAdminOnly = requireRole('admin');

// ==========================================
// 1. DASHBOARD
// ==========================================
router.get('/dashboard', allowStaff, async (req, res) => {
  try {
    const today = getTodayWIB();
    const defaultMonth = today.slice(0, 7);
    const monthParam = String(req.query.month || defaultMonth);
    const month = /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : defaultMonth;
    const monthStart = `${month}-01`;

    const [
      countsRes,
      dailyRes,
      penempatanRes,
      recentPresensiRes,
      recentJurnalRes,
    ] = await Promise.all([
      db.query(
        `SELECT
          (SELECT COUNT(*)::int FROM siswa) AS total_siswa,
          (SELECT COUNT(*)::int FROM penempatan WHERE is_active = TRUE) AS total_penempatan,
          (SELECT COUNT(*)::int FROM presensi WHERE tanggal = $1 AND status = 'hadir') AS hadir_hari_ini,
          (SELECT COUNT(*)::int FROM jurnal WHERE status = 'pending') AS jurnal_pending,
          (SELECT COUNT(*)::int FROM pengajuan_pkl WHERE status = 'pending') AS pengajuan_pending,
          (SELECT COUNT(*)::int FROM pengajuan_jam_kerja WHERE status = 'pending') AS jam_kerja_pending`,
        [today]
      ),
      db.query(
        `SELECT
          TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
          SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END)::int AS hadir,
          SUM(CASE WHEN status = 'izin' THEN 1 ELSE 0 END)::int AS izin,
          SUM(CASE WHEN status = 'sakit' THEN 1 ELSE 0 END)::int AS sakit,
          SUM(CASE WHEN status = 'alpha' THEN 1 ELSE 0 END)::int AS alpha
         FROM presensi
         WHERE tanggal >= $1::date AND tanggal < ($1::date + INTERVAL '1 month')
         GROUP BY tanggal
         ORDER BY tanggal ASC`,
        [monthStart]
      ),
      db.query(
        `SELECT p.*, COUNT(s.id)::int AS jumlah_siswa
         FROM penempatan p
         LEFT JOIN siswa s ON s.penempatan_id = p.id
         WHERE p.is_active = TRUE
         GROUP BY p.id
         ORDER BY p.nama_perusahaan ASC`
      ),
      db.query(
        `SELECT pr.*, u.nama_lengkap, u.foto, s.nisn, s.kelas
         FROM presensi pr
         JOIN siswa s ON s.id = pr.siswa_id
         JOIN users u ON u.id = s.user_id
         ORDER BY pr.tanggal DESC, pr.created_at DESC
         LIMIT 10`
      ),
      db.query(
        `SELECT j.*, u.nama_lengkap, u.foto, s.nisn, s.kelas
         FROM jurnal j
         JOIN siswa s ON s.id = j.siswa_id
         JOIN users u ON u.id = s.user_id
         ORDER BY j.tanggal DESC, j.created_at DESC
         LIMIT 5`
      ),
    ]);

    return res.json({
      success: true,
      month,
      stats: countsRes.rows[0],
      dailyAttendance: dailyRes.rows,
      penempatanMap: penempatanRes.rows,
      recentPresensi: recentPresensiRes.rows,
      recentJurnal: recentJurnalRes.rows,
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat dashboard admin.' });
  }
});

// ==========================================
// 2. DATA SISWA
// ==========================================
router.get('/siswa', allowStaff, async (_req, res) => {
  try {
    const [siswaRes, penempatanRes, pembimbingRes] = await Promise.all([
      db.query(
        `SELECT s.*, u.username, u.nama_lengkap, u.email, u.foto, u.is_active,
                p.nama_perusahaan, g.nama_lengkap AS nama_pembimbing
         FROM siswa s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN penempatan p ON p.id = s.penempatan_id
         LEFT JOIN users g ON g.id = s.pembimbing_id
         ORDER BY s.kelas ASC, u.nama_lengkap ASC`
      ),
      db.query('SELECT id, nama_perusahaan FROM penempatan WHERE is_active = TRUE ORDER BY nama_perusahaan ASC'),
      db.query("SELECT id, nama_lengkap FROM users WHERE role = 'pembimbing' AND is_active = TRUE ORDER BY nama_lengkap ASC"),
    ]);

    return res.json({
      success: true,
      data: siswaRes.rows,
      penempatanList: penempatanRes.rows,
      pembimbingList: pembimbingRes.rows,
    });
  } catch (err) {
    console.error('Admin get siswa error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat data siswa.' });
  }
});

router.post('/siswa', allowStaff, async (req, res) => {
  const client = await db.pool.connect();
  try {
    const { nama_lengkap, nisn, kelas, email, no_hp, password } = req.body;
    if (!nama_lengkap || !nisn || !kelas || !password) {
      return res.status(400).json({ success: false, message: 'Nama lengkap, NISN, kelas, dan password wajib diisi.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password minimal 6 karakter.' });
    }

    const baseUsername = String(nama_lengkap)
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '') || String(nisn);

    const dup = await client.query(
      'SELECT id FROM users WHERE username = $1 UNION SELECT user_id FROM siswa WHERE nisn = $2',
      [baseUsername, String(nisn).trim()]
    );
    if (dup.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Username atau NISN sudah terdaftar.' });
    }

    await client.query('BEGIN');
    const hashed = await hashPassword(String(password));
    const uRes = await client.query(
      `INSERT INTO users (username, password, nama_lengkap, email, role)
       VALUES ($1, $2, $3, $4, 'siswa') RETURNING id`,
      [baseUsername, hashed, String(nama_lengkap).trim(), email ? String(email).trim() : null]
    );
    const userId = uRes.rows[0].id;
    const sRes = await client.query(
      `INSERT INTO siswa (user_id, nisn, kelas, jurusan, no_hp)
       VALUES ($1, $2, $3, 'Elektronika Industri', $4) RETURNING id`,
      [userId, String(nisn).trim(), String(kelas).trim(), no_hp ? String(no_hp).trim() : null]
    );
    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Siswa berhasil ditambahkan.',
      id: sRes.rows[0].id,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Add siswa error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menambah siswa: ' + err.message });
  } finally {
    client.release();
  }
});

router.put('/siswa/:id/assign', allowStaff, async (req, res) => {
  try {
    const siswaId = Number(req.params.id);
    const penempatanId = req.body.penempatan_id ? Number(req.body.penempatan_id) : null;
    const pembimbingId = req.body.pembimbing_id ? Number(req.body.pembimbing_id) : null;

    await db.query(
      'UPDATE siswa SET penempatan_id = $1, pembimbing_id = $2 WHERE id = $3',
      [penempatanId, pembimbingId, siswaId]
    );
    return res.json({ success: true, message: 'Penempatan & pembimbing siswa diperbarui.' });
  } catch (err) {
    console.error('Assign siswa error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui penempatan siswa.' });
  }
});

router.post('/siswa/:id/reset-password', allowStaff, async (req, res) => {
  try {
    const siswaId = Number(req.params.id);
    const { rows } = await db.query('SELECT user_id, nisn FROM siswa WHERE id = $1', [siswaId]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });
    }
    const hashed = await hashPassword(rows[0].nisn);
    await db.query('UPDATE users SET password = $1 WHERE id = $2', [hashed, rows[0].user_id]);
    return res.json({
      success: true,
      message: `Password siswa berhasil direset ke NISN (${rows[0].nisn}).`,
    });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ success: false, message: 'Gagal reset password.' });
  }
});

router.delete('/siswa/:id', allowStaff, async (req, res) => {
  try {
    const siswaId = Number(req.params.id);
    const { rows } = await db.query('SELECT user_id FROM siswa WHERE id = $1', [siswaId]);
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Siswa tidak ditemukan.' });
    }
    await db.query('DELETE FROM users WHERE id = $1', [rows[0].user_id]);
    return res.json({ success: true, message: 'Data siswa berhasil dihapus.' });
  } catch (err) {
    console.error('Delete siswa error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menghapus siswa.' });
  }
});

// ==========================================
// 3. PENEMPATAN & OSM NOMINATIM PROXY
// ==========================================
router.get('/penempatan', allowStaff, async (_req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT p.*,
        (SELECT COUNT(*)::int FROM siswa s WHERE s.penempatan_id = p.id) AS jumlah_siswa
       FROM penempatan p
       WHERE p.is_active = TRUE
       ORDER BY p.nama_perusahaan ASC`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Get penempatan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat data penempatan.' });
  }
});

router.post('/penempatan', allowStaff, async (req, res) => {
  try {
    const {
      nama_perusahaan,
      alamat,
      latitude,
      longitude,
      radius_meter = 100,
      kontak_perusahaan = null,
      tanggal_mulai = null,
      tanggal_selesai = null,
    } = req.body;

    if (!nama_perusahaan || !alamat || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'Nama perusahaan, alamat, latitude, dan longitude wajib diisi.' });
    }

    const { rows } = await db.query(
      `INSERT INTO penempatan
       (nama_perusahaan, alamat, latitude, longitude, radius_meter, kontak_perusahaan, tanggal_mulai, tanggal_selesai, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
       RETURNING *`,
      [
        String(nama_perusahaan).trim(),
        String(alamat).trim(),
        Number(latitude),
        Number(longitude),
        Math.max(10, Number(radius_meter) || 100),
        kontak_perusahaan || null,
        tanggal_mulai || null,
        tanggal_selesai || null,
      ]
    );
    return res.status(201).json({ success: true, message: 'Lokasi penempatan berhasil ditambahkan.', data: rows[0] });
  } catch (err) {
    console.error('Add penempatan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menambah penempatan.' });
  }
});

router.put('/penempatan/:id', allowStaff, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const {
      nama_perusahaan,
      alamat,
      latitude,
      longitude,
      radius_meter = 100,
      kontak_perusahaan = null,
      tanggal_mulai = null,
      tanggal_selesai = null,
    } = req.body;

    const { rows } = await db.query(
      `UPDATE penempatan
       SET nama_perusahaan = $1, alamat = $2, latitude = $3, longitude = $4,
           radius_meter = $5, kontak_perusahaan = $6, tanggal_mulai = $7, tanggal_selesai = $8
       WHERE id = $9 RETURNING *`,
      [
        String(nama_perusahaan).trim(),
        String(alamat).trim(),
        Number(latitude),
        Number(longitude),
        Math.max(10, Number(radius_meter) || 100),
        kontak_perusahaan || null,
        tanggal_mulai || null,
        tanggal_selesai || null,
        id,
      ]
    );
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Penempatan tidak ditemukan.' });
    }
    return res.json({ success: true, message: 'Lokasi penempatan diperbarui.', data: rows[0] });
  } catch (err) {
    console.error('Update penempatan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui penempatan.' });
  }
});

router.delete('/penempatan/:id', allowStaff, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.query('UPDATE penempatan SET is_active = FALSE WHERE id = $1', [id]);
    return res.json({ success: true, message: 'Lokasi penempatan dinonaktifkan.' });
  } catch (err) {
    console.error('Delete penempatan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menghapus penempatan.' });
  }
});

router.get('/osm-search', allowStaff, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 3) return res.json([]);
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&countrycodes=id`;
    const r = await fetch(url, {
      headers: { 'User-Agent': 'ELINAPKLTracker/2.0 (admin_elina@localhost)' },
    });
    const data = await r.json();
    return res.json(data);
  } catch (err) {
    console.error('OSM proxy error:', err);
    return res.json([]);
  }
});

// ==========================================
// 4. REKAP PRESENSI & EXCEL EXPORT
// ==========================================
function buildPresensiQuery(query) {
  const today = getTodayWIB();
  const from = query.from || `${today.slice(0, 7)}-01`;
  const to = query.to || today;
  const params = [from, to];
  const where = ['pr.tanggal >= $1::date', 'pr.tanggal <= $2::date'];

  if (query.siswa_id) {
    params.push(Number(query.siswa_id));
    where.push(`pr.siswa_id = $${params.length}`);
  }
  if (query.status && ['hadir', 'izin', 'sakit', 'alpha'].includes(query.status)) {
    params.push(query.status);
    where.push(`pr.status = $${params.length}`);
  }

  const sql = `
    SELECT pr.*, s.nisn, s.kelas, u.nama_lengkap, u.foto, p.nama_perusahaan
    FROM presensi pr
    JOIN siswa s ON s.id = pr.siswa_id
    JOIN users u ON u.id = s.user_id
    LEFT JOIN penempatan p ON p.id = s.penempatan_id
    WHERE ${where.join(' AND ')}
    ORDER BY s.kelas ASC, u.nama_lengkap ASC, pr.tanggal DESC
  `;
  return { sql, params, from, to };
}

router.get('/presensi', allowStaff, async (req, res) => {
  try {
    const { sql, params, from, to } = buildPresensiQuery(req.query);
    const [presensiRes, siswaListRes] = await Promise.all([
      db.query(sql, params),
      db.query(
        `SELECT s.id, u.nama_lengkap, s.kelas
         FROM siswa s JOIN users u ON u.id = s.user_id
         ORDER BY s.kelas ASC, u.nama_lengkap ASC`
      ),
    ]);

    const summary = { hadir: 0, izin: 0, sakit: 0, alpha: 0 };
    for (const r of presensiRes.rows) {
      if (summary[r.status] !== undefined) summary[r.status]++;
    }

    return res.json({
      success: true,
      from,
      to,
      summary,
      data: presensiRes.rows,
      siswaList: siswaListRes.rows,
    });
  } catch (err) {
    console.error('Get presensi error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat rekap presensi.' });
  }
});

router.get('/presensi/export', allowStaff, async (req, res) => {
  try {
    const { sql, params } = buildPresensiQuery(req.query);
    const { rows } = await db.query(sql, params);

    const esc = (v) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = rows
      .map(
        (r, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>'${esc(r.nisn)}</td>
        <td>${esc(r.nama_lengkap)}</td>
        <td>${esc(r.kelas)}</td>
        <td>${esc(r.nama_perusahaan || '-')}</td>
        <td>${esc(String(r.tanggal).slice(0, 10))}</td>
        <td>${esc(r.jam_masuk || '-')}</td>
        <td>${esc(r.jam_keluar || '-')}</td>
        <td>${esc(r.status)}</td>
        <td>${esc(r.keterangan || '-')}</td>
        <td>${r.jarak_masuk !== null ? `${r.jarak_masuk} m` : '-'}</td>
      </tr>`
      )
      .join('');

    const html = `
      <html><head><meta charset="utf-8" /></head><body>
      <table border="1">
        <thead>
          <tr>
            <th>No</th><th>NISN</th><th>Nama Siswa</th><th>Kelas</th><th>Perusahaan</th>
            <th>Tanggal</th><th>Jam Masuk</th><th>Jam Keluar</th><th>Status</th>
            <th>Keterangan</th><th>Jarak Masuk</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table></body></html>`;

    const filename = `Rekap_Presensi_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.xls`;
    res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(html);
  } catch (err) {
    console.error('Export presensi error:', err);
    return res.status(500).json({ success: false, message: 'Gagal export presensi.' });
  }
});

// ==========================================
// 5. JURNAL PKL
// ==========================================
router.get('/jurnal', allowStaff, async (req, res) => {
  try {
    const params = [];
    const where = [];
    if (req.query.siswa_id) {
      params.push(Number(req.query.siswa_id));
      where.push(`j.siswa_id = $${params.length}`);
    }
    if (req.query.status && ['pending', 'disetujui', 'revisi'].includes(req.query.status)) {
      params.push(req.query.status);
      where.push(`j.status = $${params.length}`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [jurnalRes, siswaListRes] = await Promise.all([
      db.query(
        `SELECT j.*, s.nisn, s.kelas, u.nama_lengkap, u.foto, p.nama_perusahaan
         FROM jurnal j
         JOIN siswa s ON s.id = j.siswa_id
         JOIN users u ON u.id = s.user_id
         LEFT JOIN penempatan p ON p.id = s.penempatan_id
         ${whereSql}
         ORDER BY j.tanggal DESC, j.created_at DESC`,
        params
      ),
      db.query(
        `SELECT s.id, u.nama_lengkap, s.kelas
         FROM siswa s JOIN users u ON u.id = s.user_id
         ORDER BY s.kelas ASC, u.nama_lengkap ASC`
      ),
    ]);

    return res.json({ success: true, data: jurnalRes.rows, siswaList: siswaListRes.rows });
  } catch (err) {
    console.error('Get jurnal error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat jurnal.' });
  }
});

router.put('/jurnal/:id/review', allowStaff, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, catatan_pembimbing = '' } = req.body;
    if (!['pending', 'disetujui', 'revisi'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status tidak valid.' });
    }

    const { rows } = await db.query(
      `UPDATE jurnal SET status = $1, catatan_pembimbing = $2
       WHERE id = $3 RETURNING siswa_id, judul_kegiatan`,
      [status, catatan_pembimbing, id]
    );
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Jurnal tidak ditemukan.' });
    }

    if (status === 'disetujui' || status === 'revisi') {
      const sRes = await db.query('SELECT user_id FROM siswa WHERE id = $1', [rows[0].siswa_id]);
      if (sRes.rows[0]) {
        const msg =
          status === 'disetujui'
            ? `Jurnal "${rows[0].judul_kegiatan}" telah disetujui.`
            : `Jurnal "${rows[0].judul_kegiatan}" perlu revisi. Catatan: ${catatan_pembimbing}`;
        await addNotifikasi(sRes.rows[0].user_id, 'jurnal', msg, '/siswa/jurnal');
      }
    }

    return res.json({ success: true, message: 'Review jurnal berhasil disimpan.' });
  } catch (err) {
    console.error('Review jurnal error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menyimpan review jurnal.' });
  }
});

// ==========================================
// 6. PENGAJUAN PKL
// ==========================================
router.get('/pengajuan', allowStaff, async (req, res) => {
  try {
    const params = [];
    const where = [];
    if (req.query.status && ['pending', 'disetujui', 'revisi', 'ditolak', 'mutasi'].includes(req.query.status)) {
      params.push(req.query.status);
      where.push(`pp.status = $${params.length}`);
    }
    if (req.query.kelas) {
      params.push(req.query.kelas);
      where.push(`s.kelas = $${params.length}`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [listRes, countsRes] = await Promise.all([
      db.query(
        `SELECT pp.*, s.nisn, s.kelas, u.nama_lengkap, u.foto, r.nama_lengkap AS reviewer_name
         FROM pengajuan_pkl pp
         JOIN siswa s ON s.id = pp.siswa_id
         JOIN users u ON u.id = s.user_id
         LEFT JOIN users r ON r.id = pp.reviewed_by
         ${whereSql}
         ORDER BY
           CASE pp.status
             WHEN 'pending' THEN 1
             WHEN 'revisi' THEN 2
             WHEN 'disetujui' THEN 3
             ELSE 4
           END,
           pp.created_at DESC`,
        params
      ),
      db.query(
        `SELECT
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END)::int AS pending,
          SUM(CASE WHEN status = 'disetujui' THEN 1 ELSE 0 END)::int AS disetujui,
          SUM(CASE WHEN status = 'ditolak' THEN 1 ELSE 0 END)::int AS ditolak,
          SUM(CASE WHEN status = 'revisi' THEN 1 ELSE 0 END)::int AS revisi
         FROM pengajuan_pkl`
      ),
    ]);

    return res.json({
      success: true,
      counts: countsRes.rows[0],
      data: listRes.rows,
    });
  } catch (err) {
    console.error('Get pengajuan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat pengajuan PKL.' });
  }
});

router.put('/pengajuan/:id/review', allowStaff, async (req, res) => {
  const client = await db.pool.connect();
  try {
    const id = Number(req.params.id);
    const { status, catatan_admin = '' } = req.body;
    if (!['disetujui', 'ditolak', 'revisi'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status review tidak valid.' });
    }
    if (['ditolak', 'revisi'].includes(status) && !String(catatan_admin).trim()) {
      return res.status(400).json({ success: false, message: 'Catatan admin wajib diisi untuk status ditolak/revisi.' });
    }

    await client.query('BEGIN');
    const pRes = await client.query(
      `SELECT pp.*, s.user_id, s.penempatan_id AS old_penempatan_id
       FROM pengajuan_pkl pp
       JOIN siswa s ON s.id = pp.siswa_id
       WHERE pp.id = $1`,
      [id]
    );
    const pengajuan = pRes.rows[0];
    if (!pengajuan) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Pengajuan tidak ditemukan.' });
    }

    await client.query(
      `UPDATE pengajuan_pkl
       SET status = $1, catatan_admin = $2, reviewed_by = $3, reviewed_at = NOW()
       WHERE id = $4`,
      [status, catatan_admin, req.user.id, id]
    );

    if (status === 'disetujui') {
      // 1. Insert new penempatan
      const lat = pengajuan.latitude ?? -6.2;
      const lng = pengajuan.longitude ?? 106.84;
      const newPen = await client.query(
        `INSERT INTO penempatan
         (nama_perusahaan, alamat, latitude, longitude, radius_meter, kontak_perusahaan, tanggal_mulai, tanggal_selesai, is_active)
         VALUES ($1, $2, $3, $4, 50, $5, $6, $7, TRUE)
         RETURNING id`,
        [
          pengajuan.nama_perusahaan,
          pengajuan.alamat_perusahaan,
          lat,
          lng,
          pengajuan.no_telp_perusahaan || null,
          pengajuan.tanggal_mulai,
          pengajuan.tanggal_selesai,
        ]
      );
      const newPenempatanId = newPen.rows[0].id;

      // 2. Mark previous approved pengajuan for same student as mutasi
      await client.query(
        `UPDATE pengajuan_pkl SET status = 'mutasi'
         WHERE siswa_id = $1 AND id <> $2 AND status = 'disetujui'`,
        [pengajuan.siswa_id, id]
      );

      // 3. Deactivate old penempatan if student had one
      if (pengajuan.old_penempatan_id) {
        await client.query('UPDATE penempatan SET is_active = FALSE WHERE id = $1', [
          pengajuan.old_penempatan_id,
        ]);
      }

      // 4. Assign new penempatan to student
      await client.query('UPDATE siswa SET penempatan_id = $1 WHERE id = $2', [
        newPenempatanId,
        pengajuan.siswa_id,
      ]);
    }

    const notifMsg =
      status === 'disetujui'
        ? `Pengajuan PKL ke "${pengajuan.nama_perusahaan}" telah disetujui!`
        : status === 'revisi'
        ? `Pengajuan PKL ke "${pengajuan.nama_perusahaan}" perlu revisi: ${catatan_admin}`
        : `Pengajuan PKL ke "${pengajuan.nama_perusahaan}" ditolak: ${catatan_admin}`;

    await client.query(
      'INSERT INTO notifikasi (user_id, tipe, pesan, link) VALUES ($1, $2, $3, $4)',
      [pengajuan.user_id, 'pengajuan', notifMsg, '/siswa/pengajuan']
    );

    await client.query('COMMIT');
    return res.json({ success: true, message: 'Pengajuan PKL berhasil direview.' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Review pengajuan error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mereview pengajuan PKL.' });
  } finally {
    client.release();
  }
});

// ==========================================
// 7. VALIDASI JAM KERJA
// ==========================================
router.get('/jam-kerja', allowStaff, async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    const params = [];
    let whereSql = '';
    if (status !== 'all' && ['pending', 'disetujui', 'ditolak'].includes(status)) {
      params.push(status);
      whereSql = 'WHERE jk.status = $1';
    }

    const { rows } = await db.query(
      `SELECT jk.*, s.nisn, s.kelas, u.nama_lengkap, u.foto, p.nama_perusahaan
       FROM pengajuan_jam_kerja jk
       JOIN siswa s ON s.id = jk.siswa_id
       JOIN users u ON u.id = s.user_id
       LEFT JOIN penempatan p ON p.id = s.penempatan_id
       ${whereSql}
       ORDER BY jk.created_at DESC`,
      params
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Get jam kerja error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat pengajuan jam kerja.' });
  }
});

router.put('/jam-kerja/:id/review', allowStaff, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, catatan_admin = '' } = req.body;
    if (!['disetujui', 'ditolak'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status tidak valid.' });
    }

    const { rows } = await db.query(
      `UPDATE pengajuan_jam_kerja SET status = $1, catatan_admin = $2
       WHERE id = $3 RETURNING siswa_id, jam_masuk, jam_pulang`,
      [status, catatan_admin, id]
    );
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Data pengajuan jam kerja tidak ditemukan.' });
    }

    const sRes = await db.query('SELECT user_id FROM siswa WHERE id = $1', [rows[0].siswa_id]);
    if (sRes.rows[0]) {
      const msg =
        status === 'disetujui'
          ? `Pengajuan jam kerja (${String(rows[0].jam_masuk).slice(0, 5)} - ${String(rows[0].jam_pulang).slice(0, 5)}) telah disetujui.`
          : `Pengajuan jam kerja ditolak. ${catatan_admin}`;
      await addNotifikasi(sRes.rows[0].user_id, 'jam_kerja', msg, '/siswa/jam-kerja');
    }

    return res.json({ success: true, message: 'Validasi jam kerja berhasil disimpan.' });
  } catch (err) {
    console.error('Review jam kerja error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menyimpan validasi jam kerja.' });
  }
});

// ==========================================
// 8. KELOLA GURU / PEMBIMBING (ADMIN ONLY)
// ==========================================
router.get('/guru', allowAdminOnly, async (_req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT u.id, u.username, u.nama_lengkap, u.email, u.foto, u.is_active, u.created_at,
        (SELECT COUNT(*)::int FROM siswa s WHERE s.pembimbing_id = u.id) AS jumlah_siswa
       FROM users u
       WHERE u.role = 'pembimbing'
       ORDER BY u.nama_lengkap ASC`
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Get guru error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat data guru pembimbing.' });
  }
});

router.post('/guru', allowAdminOnly, async (req, res) => {
  try {
    const { username, nama_lengkap, email = null, password } = req.body;
    if (!username || !nama_lengkap || !password) {
      return res.status(400).json({ success: false, message: 'Username, nama lengkap, dan password wajib diisi.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password minimal 6 karakter.' });
    }

    const dup = await db.query('SELECT id FROM users WHERE username = $1', [String(username).trim()]);
    if (dup.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
    }

    const hashed = await hashPassword(String(password));
    const { rows } = await db.query(
      `INSERT INTO users (username, password, nama_lengkap, email, role, is_active)
       VALUES ($1, $2, $3, $4, 'pembimbing', TRUE)
       RETURNING id, username, nama_lengkap, email, is_active, created_at`,
      [String(username).trim(), hashed, String(nama_lengkap).trim(), email ? String(email).trim() : null]
    );
    return res.status(201).json({ success: true, message: 'Akun pembimbing berhasil dibuat.', data: rows[0] });
  } catch (err) {
    console.error('Create guru error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menambah pembimbing.' });
  }
});

router.put('/guru/:id', allowAdminOnly, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { nama_lengkap, email = null, password } = req.body;
    if (!nama_lengkap) {
      return res.status(400).json({ success: false, message: 'Nama lengkap wajib diisi.' });
    }

    if (password && String(password).length > 0) {
      if (String(password).length < 6) {
        return res.status(400).json({ success: false, message: 'Password minimal 6 karakter.' });
      }
      const hashed = await hashPassword(String(password));
      await db.query(
        `UPDATE users SET nama_lengkap = $1, email = $2, password = $3
         WHERE id = $4 AND role = 'pembimbing'`,
        [String(nama_lengkap).trim(), email ? String(email).trim() : null, hashed, id]
      );
    } else {
      await db.query(
        `UPDATE users SET nama_lengkap = $1, email = $2
         WHERE id = $3 AND role = 'pembimbing'`,
        [String(nama_lengkap).trim(), email ? String(email).trim() : null, id]
      );
    }
    return res.json({ success: true, message: 'Data pembimbing diperbarui.' });
  } catch (err) {
    console.error('Update guru error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui pembimbing.' });
  }
});

router.patch('/guru/:id/toggle', allowAdminOnly, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { rows } = await db.query(
      `UPDATE users SET is_active = NOT is_active
       WHERE id = $1 AND role = 'pembimbing' RETURNING is_active`,
      [id]
    );
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Pembimbing tidak ditemukan.' });
    }
    return res.json({
      success: true,
      is_active: rows[0].is_active,
      message: rows[0].is_active ? 'Akun pembimbing diaktifkan.' : 'Akun pembimbing dinonaktifkan.',
    });
  } catch (err) {
    console.error('Toggle guru error:', err);
    return res.status(500).json({ success: false, message: 'Gagal mengubah status pembimbing.' });
  }
});

router.delete('/guru/:id', allowAdminOnly, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const check = await db.query('SELECT COUNT(*)::int AS cnt FROM siswa WHERE pembimbing_id = $1', [id]);
    if (check.rows[0].cnt > 0) {
      return res.status(400).json({
        success: false,
        message: 'Tidak dapat menghapus pembimbing yang masih membimbing siswa.',
      });
    }
    await db.query("DELETE FROM users WHERE id = $1 AND role = 'pembimbing'", [id]);
    return res.json({ success: true, message: 'Akun pembimbing berhasil dihapus.' });
  } catch (err) {
    console.error('Delete guru error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menghapus pembimbing.' });
  }
});

module.exports = router;
