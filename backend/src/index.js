const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const db = require('./config/db');
const { UPLOADS_ROOT } = require('./utils/helpers');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const siswaRoutes = require('./routes/siswa');
const notifikasiRoutes = require('./routes/notifikasi');

const app = express();
const PORT = Number(process.env.PORT || process.env.BACKEND_PORT || 5000);
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

app.use(
  cors({
    origin: [FRONTEND_URL, 'http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Static uploads
app.use('/uploads', express.static(UPLOADS_ROOT));

// Health check with PostgreSQL ping
app.get('/api/health', async (_req, res) => {
  try {
    const result = await db.query('SELECT NOW() AS now, current_database() AS db');
    return res.json({
      success: true,
      service: 'ELINA Backend API',
      database: result.rows[0].db,
      timestamp: result.rows[0].now,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'PostgreSQL connection failed',
      error: err.message,
    });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/siswa', siswaRoutes);
app.use('/api/notifikasi', notifikasiRoutes);

// Global error handler (including multer errors)
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  return res.status(400).json({
    success: false,
    message: err.message || 'Terjadi kesalahan pada server.',
  });
});

app.listen(PORT, () => {
  console.log(`ELINA Backend running on http://localhost:${PORT}`);
});
