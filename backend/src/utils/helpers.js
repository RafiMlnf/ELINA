const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

// Ensure upload subdirectories exist
for (const sub of ['jurnal', 'presensi', 'pengajuan', 'foto', 'profil']) {
  fs.mkdirSync(path.join(UPLOADS_ROOT, sub), { recursive: true });
}

/**
 * Verify password compatible with both PHP bcrypt ($2y$) and Node bcryptjs ($2a$/$2b$)
 */
async function verifyPassword(plain, hash) {
  if (!plain || !hash) return false;
  const normalizedHash = hash.startsWith('$2y$') ? '$2a$' + hash.slice(4) : hash;
  return bcrypt.compare(plain, normalizedHash);
}

async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

/**
 * Haversine distance in meters
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Save base64 data URL image to uploads/<folder>/<filename>
 * Returns relative path "<folder>/<filename>" or filename for profil
 */
function saveBase64Image(base64Data, folder, filename) {
  const matches = base64Data.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
  const raw = matches ? matches[2] : base64Data;
  const buffer = Buffer.from(raw, 'base64');
  const fullPath = path.join(UPLOADS_ROOT, folder, filename);
  fs.writeFileSync(fullPath, buffer);
  return `${folder}/${filename}`;
}

/**
 * Notification helpers
 */
async function addNotifikasi(userId, tipe, pesan, link = null) {
  await db.query(
    'INSERT INTO notifikasi (user_id, tipe, pesan, link) VALUES ($1, $2, $3, $4)',
    [userId, tipe, pesan, link]
  );
}

async function countUnreadNotifikasi(userId, tipe = null) {
  if (tipe) {
    const res = await db.query(
      'SELECT COUNT(*)::int AS cnt FROM notifikasi WHERE user_id = $1 AND tipe = $2 AND is_read = FALSE',
      [userId, tipe]
    );
    return res.rows[0].cnt;
  }
  const res = await db.query(
    'SELECT COUNT(*)::int AS cnt FROM notifikasi WHERE user_id = $1 AND is_read = FALSE',
    [userId]
  );
  return res.rows[0].cnt;
}

async function markNotifikasiRead(userId, tipe) {
  await db.query(
    'UPDATE notifikasi SET is_read = TRUE WHERE user_id = $1 AND tipe = $2 AND is_read = FALSE',
    [userId, tipe]
  );
}

function getTodayWIB() {
  // Format YYYY-MM-DD in Asia/Jakarta
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(now);
}

function getNowTimeWIB() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return fmt.format(now);
}

module.exports = {
  UPLOADS_ROOT,
  verifyPassword,
  hashPassword,
  haversineDistance,
  saveBase64Image,
  addNotifikasi,
  countUnreadNotifikasi,
  markNotifikasiRead,
  getTodayWIB,
  getNowTimeWIB,
};
