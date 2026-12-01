const express = require('express');
const crypto = require('crypto');
const db = require('../config/db');
const { verifyPassword, hashPassword } = require('../utils/helpers');
const {
  signToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
} = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login
// Supports username or NISN; optional `portal`: 'siswa' | 'admin'
router.post('/login', async (req, res) => {
  try {
    const identifier = String(req.body.username || req.body.nisn || '').trim();
    const password = String(req.body.password || '');
    const portal = req.body.portal || null;

    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: 'Username/NISN dan password wajib diisi.' });
    }

    // 1. Lookup by username
    let { rows } = await db.query(
      'SELECT * FROM users WHERE username = $1 AND is_active = TRUE LIMIT 1',
      [identifier]
    );
    let user = rows[0];

    // 2. Fallback: lookup by siswa.nisn
    if (!user) {
      const resNisn = await db.query(
        `SELECT u.* FROM users u
         JOIN siswa s ON s.user_id = u.id
         WHERE s.nisn = $1 AND u.is_active = TRUE LIMIT 1`,
        [identifier]
      );
      user = resNisn.rows[0];
    }

    if (!user || !(await verifyPassword(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Username/NISN atau password salah.' });
    }

    if (portal === 'siswa' && user.role !== 'siswa') {
      return res.status(403).json({
        success: false,
        message: 'Akun ini bukan akun siswa. Silakan login melalui portal Admin/Pembimbing.',
      });
    }
    if (portal === 'admin' && !['admin', 'pembimbing'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Akun ini bukan akun Admin atau Pembimbing. Silakan login melalui portal Siswa.',
      });
    }

    let siswaId = null;
    if (user.role === 'siswa') {
      const sRes = await db.query('SELECT id FROM siswa WHERE user_id = $1 LIMIT 1', [user.id]);
      siswaId = sRes.rows[0]?.id || null;
    }

    const tokenPayload = {
      id: user.id,
      username: user.username,
      nama_lengkap: user.nama_lengkap,
      email: user.email,
      role: user.role,
      foto: user.foto,
      siswa_id: siswaId,
    };

    const token = signToken(tokenPayload);
    setAuthCookie(res, token);

    return res.json({
      success: true,
      message: 'Login berhasil.',
      token,
      user: tokenPayload,
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan saat login.' });
  }
});

// POST /api/auth/register (Siswa self-registration)
router.post('/register', async (req, res) => {
  const client = await db.pool.connect();
  try {
    const nisn = String(req.body.nisn || '').replace(/[^0-9]/g, '');
    const kelas = String(req.body.kelas || '').trim();
    const nama_lengkap = String(req.body.nama_lengkap || '').trim();
    const email = req.body.email ? String(req.body.email).trim() : null;
    const no_hp = req.body.no_hp ? String(req.body.no_hp).trim() : null;
    const password = String(req.body.password || '');
    const confirm_password = String(req.body.confirm_password || '');

    if (!nisn || !kelas || !nama_lengkap || !password) {
      return res.status(400).json({ success: false, message: 'NISN, kelas, nama lengkap, dan password wajib diisi.' });
    }
    if (nisn.length > 20) {
      return res.status(400).json({ success: false, message: 'NISN tidak valid.' });
    }
    if (!['XII ELIN 1', 'XII ELIN 2'].includes(kelas)) {
      return res.status(400).json({ success: false, message: 'Pilihan kelas tidak valid.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password minimal 6 karakter.' });
    }
    if (confirm_password && password !== confirm_password) {
      return res.status(400).json({ success: false, message: 'Konfirmasi password tidak cocok.' });
    }

    const dup = await client.query(
      'SELECT id FROM users WHERE username = $1 UNION SELECT user_id FROM siswa WHERE nisn = $1',
      [nisn]
    );
    if (dup.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'NISN sudah terdaftar. Hubungi guru/admin jika ada masalah.',
      });
    }

    await client.query('BEGIN');
    const hashed = await hashPassword(password);
    const uRes = await client.query(
      `INSERT INTO users (username, password, nama_lengkap, email, role)
       VALUES ($1, $2, $3, $4, 'siswa') RETURNING id`,
      [nisn, hashed, nama_lengkap, email]
    );
    const userId = uRes.rows[0].id;

    await client.query(
      `INSERT INTO siswa (user_id, nisn, kelas, jurusan, no_hp)
       VALUES ($1, $2, $3, 'Elektronika Industri', $4)`,
      [userId, nisn, kelas, no_hp]
    );

    await client.query('COMMIT');
    return res.status(201).json({
      success: true,
      message: 'Registrasi berhasil! Silakan login menggunakan NISN Anda.',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Register error:', err);
    return res.status(500).json({ success: false, message: 'Gagal registrasi: ' + err.message });
  } finally {
    client.release();
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT id, username, nama_lengkap, email, role, foto, is_active FROM users WHERE id = $1 AND is_active = TRUE',
      [req.user.id]
    );
    const user = rows[0];
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ success: false, message: 'Akun tidak ditemukan atau nonaktif.' });
    }

    let siswaId = null;
    if (user.role === 'siswa') {
      const sRes = await db.query('SELECT id, nisn, kelas, jurusan, alamat_kost, penempatan_id FROM siswa WHERE user_id = $1', [user.id]);
      if (sRes.rows[0]) {
        siswaId = sRes.rows[0].id;
        user.siswa = sRes.rows[0];
      }
    }
    user.siswa_id = siswaId;

    return res.json({ success: true, user });
  } catch (err) {
    console.error('Auth me error:', err);
    return res.status(500).json({ success: false, message: 'Gagal memuat profil sesi.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ success: true, message: 'Logout berhasil.' });
});

// GET /api/auth/google (Optional Google OAuth redirect)
router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback';
  if (!clientId) {
    const fe = process.env.FRONTEND_URL || 'http://localhost:3000';
    return res.redirect(`${fe}/login?error=google_not_configured`);
  }
  const state = crypto.randomBytes(16).toString('hex');
  res.cookie('google_oauth_state', state, { httpOnly: true, maxAge: 10 * 60 * 1000 });
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'email profile',
    state,
    prompt: 'select_account',
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

// GET /api/auth/google/callback
router.get('/google/callback', async (req, res) => {
  const fe = process.env.FRONTEND_URL || 'http://localhost:3000';
  try {
    const { code, state } = req.query;
    if (!code || !state || state !== req.cookies.google_oauth_state) {
      return res.redirect(`${fe}/login?error=invalid_state`);
    }
    res.clearCookie('google_oauth_state');

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback',
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return res.redirect(`${fe}/login?error=google_token_failed`);
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await userInfoRes.json();
    if (!profile.email) {
      return res.redirect(`${fe}/login?error=google_no_email`);
    }

    const { rows } = await db.query(
      'SELECT * FROM users WHERE email = $1 AND is_active = TRUE LIMIT 1',
      [profile.email]
    );
    const user = rows[0];
    if (!user) {
      return res.redirect(`${fe}/login?error=email_not_registered`);
    }

    if (!user.foto && profile.picture) {
      await db.query('UPDATE users SET foto = $1 WHERE id = $2', [profile.picture, user.id]);
      user.foto = profile.picture;
    }

    let siswaId = null;
    if (user.role === 'siswa') {
      const sRes = await db.query('SELECT id FROM siswa WHERE user_id = $1 LIMIT 1', [user.id]);
      siswaId = sRes.rows[0]?.id || null;
    }

    const token = signToken({
      id: user.id,
      username: user.username,
      nama_lengkap: user.nama_lengkap,
      email: user.email,
      role: user.role,
      foto: user.foto,
      siswa_id: siswaId,
    });
    setAuthCookie(res, token);

    const dest = ['admin', 'pembimbing'].includes(user.role) ? '/admin' : '/siswa';
    return res.redirect(`${fe}${dest}`);
  } catch (err) {
    console.error('Google OAuth error:', err);
    return res.redirect(`${fe}/login?error=google_failed`);
  }
});

module.exports = router;
