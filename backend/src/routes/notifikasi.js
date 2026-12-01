const express = require('express');
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { markNotifikasiRead } = require('../utils/helpers');

const router = express.Router();

// GET /api/notifikasi — Unread counts grouped by tipe + recent unread list
router.get('/', requireAuth, async (req, res) => {
  try {
    const countsRes = await db.query(
      `SELECT tipe, COUNT(*)::int AS count
       FROM notifikasi
       WHERE user_id = $1 AND is_read = FALSE
       GROUP BY tipe`,
      [req.user.id]
    );
    const counts = { pengajuan: 0, jurnal: 0, jam_kerja: 0, total: 0 };
    for (const row of countsRes.rows) {
      counts[row.tipe] = row.count;
      counts.total += row.count;
    }

    const listRes = await db.query(
      `SELECT id, tipe, pesan, link, is_read, created_at
       FROM notifikasi
       WHERE user_id = $1 AND is_read = FALSE
       ORDER BY created_at DESC
       LIMIT 10`,
      [req.user.id]
    );

    return res.json({ success: true, counts, data: listRes.rows });
  } catch (err) {
    console.error('Get notifikasi error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat notifikasi.' });
  }
});

// GET /api/notifikasi/check?init=1 | ?last_id=123
router.get('/check', requireAuth, async (req, res) => {
  try {
    if (req.query.init === '1') {
      const { rows } = await db.query(
        'SELECT COALESCE(MAX(id), 0)::int AS max_id FROM notifikasi WHERE user_id = $1',
        [req.user.id]
      );
      return res.json({ success: true, max_id: rows[0].max_id });
    }

    const lastId = Number(req.query.last_id || 0);
    const { rows } = await db.query(
      `SELECT id, tipe, pesan, link, created_at
       FROM notifikasi
       WHERE user_id = $1 AND id > $2
       ORDER BY id ASC`,
      [req.user.id, lastId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Check notifikasi error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memeriksa notifikasi.' });
  }
});

// POST /api/notifikasi/read
router.post('/read', requireAuth, async (req, res) => {
  try {
    const { tipe } = req.body;
    if (tipe) {
      await markNotifikasiRead(req.user.id, tipe);
    } else {
      await db.query('UPDATE notifikasi SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE', [req.user.id]);
    }
    return res.json({ success: true });
  } catch (err) {
    console.error('Read notifikasi error:', err);
    return res.status(500).json({ success: false, message: 'Gagal menandai notifikasi.' });
  }
});

module.exports = router;
