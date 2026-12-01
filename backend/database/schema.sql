-- ELINA — PostgreSQL Schema
-- Migrated from MySQL/MariaDB (pkltracker_elina) to PostgreSQL 18

DROP TABLE IF EXISTS notifikasi CASCADE;
DROP TABLE IF EXISTS pengajuan_jam_kerja CASCADE;
DROP TABLE IF EXISTS pengajuan_pkl CASCADE;
DROP TABLE IF EXISTS jurnal CASCADE;
DROP TABLE IF EXISTS presensi CASCADE;
DROP TABLE IF EXISTS siswa CASCADE;
DROP TABLE IF EXISTS penempatan CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Trigger function for auto-updating updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. users
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  email VARCHAR(100) DEFAULT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'siswa' CHECK (role IN ('admin', 'pembimbing', 'siswa')),
  foto VARCHAR(255) DEFAULT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. penempatan
CREATE TABLE penempatan (
  id SERIAL PRIMARY KEY,
  nama_perusahaan VARCHAR(150) NOT NULL,
  alamat TEXT NOT NULL,
  latitude NUMERIC(10,8) NOT NULL,
  longitude NUMERIC(11,8) NOT NULL,
  radius_meter INTEGER NOT NULL DEFAULT 100,
  kontak_perusahaan VARCHAR(100) DEFAULT NULL,
  tanggal_mulai DATE DEFAULT NULL,
  tanggal_selesai DATE DEFAULT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. siswa
CREATE TABLE siswa (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nisn VARCHAR(20) NOT NULL UNIQUE,
  kelas VARCHAR(20) NOT NULL,
  jurusan VARCHAR(100) NOT NULL,
  no_hp VARCHAR(20) DEFAULT NULL,
  penempatan_id INTEGER DEFAULT NULL REFERENCES penempatan(id) ON DELETE SET NULL,
  pembimbing_id INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  alamat_rumah TEXT DEFAULT NULL,
  lat_rumah NUMERIC(10,8) DEFAULT NULL,
  long_rumah NUMERIC(11,8) DEFAULT NULL,
  alamat_kost TEXT DEFAULT NULL
);

CREATE INDEX idx_siswa_user_id ON siswa(user_id);
CREATE INDEX idx_siswa_penempatan_id ON siswa(penempatan_id);
CREATE INDEX idx_siswa_pembimbing_id ON siswa(pembimbing_id);

-- 4. presensi
CREATE TABLE presensi (
  id SERIAL PRIMARY KEY,
  siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL,
  jam_masuk TIME DEFAULT NULL,
  jam_keluar TIME DEFAULT NULL,
  lat_masuk NUMERIC(10,8) DEFAULT NULL,
  lng_masuk NUMERIC(11,8) DEFAULT NULL,
  lat_keluar NUMERIC(10,8) DEFAULT NULL,
  lng_keluar NUMERIC(11,8) DEFAULT NULL,
  jarak_masuk NUMERIC(10,2) DEFAULT NULL,
  jarak_keluar NUMERIC(10,2) DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'hadir' CHECK (status IN ('hadir', 'izin', 'sakit', 'alpha')),
  keterangan TEXT DEFAULT NULL,
  foto_masuk VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  foto_keluar VARCHAR(255) DEFAULT NULL,
  CONSTRAINT unique_presensi UNIQUE (siswa_id, tanggal)
);

CREATE INDEX idx_presensi_siswa_id ON presensi(siswa_id);
CREATE INDEX idx_presensi_tanggal ON presensi(tanggal);

-- 5. jurnal
CREATE TABLE jurnal (
  id SERIAL PRIMARY KEY,
  siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL,
  judul_kegiatan VARCHAR(200) NOT NULL,
  deskripsi_kegiatan TEXT NOT NULL,
  foto_kegiatan VARCHAR(255) DEFAULT NULL,
  file_laporan VARCHAR(255) DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'disetujui', 'revisi')),
  catatan_pembimbing TEXT DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_jurnal_siswa_id ON jurnal(siswa_id);
CREATE INDEX idx_jurnal_tanggal ON jurnal(tanggal);

CREATE TRIGGER trg_jurnal_updated_at
  BEFORE UPDATE ON jurnal
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. pengajuan_pkl
CREATE TABLE pengajuan_pkl (
  id SERIAL PRIMARY KEY,
  siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
  nama_perusahaan VARCHAR(150) NOT NULL,
  alamat_perusahaan TEXT NOT NULL,
  bidang_usaha VARCHAR(100) DEFAULT NULL,
  nama_pimpinan VARCHAR(100) DEFAULT NULL,
  no_telp_perusahaan VARCHAR(30) DEFAULT NULL,
  email_perusahaan VARCHAR(100) DEFAULT NULL,
  latitude NUMERIC(10,8) DEFAULT NULL,
  longitude NUMERIC(11,8) DEFAULT NULL,
  tanggal_mulai DATE NOT NULL,
  tanggal_selesai DATE NOT NULL,
  surat_permohonan VARCHAR(255) DEFAULT NULL,
  surat_balasan VARCHAR(255) DEFAULT NULL,
  dokumen_pendukung VARCHAR(255) DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'disetujui', 'ditolak', 'revisi', 'mutasi')),
  catatan_admin TEXT DEFAULT NULL,
  reviewed_by INTEGER DEFAULT NULL REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMP DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pengajuan_pkl_siswa_id ON pengajuan_pkl(siswa_id);
CREATE INDEX idx_pengajuan_pkl_reviewed_by ON pengajuan_pkl(reviewed_by);

CREATE TRIGGER trg_pengajuan_pkl_updated_at
  BEFORE UPDATE ON pengajuan_pkl
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7. pengajuan_jam_kerja
CREATE TABLE pengajuan_jam_kerja (
  id SERIAL PRIMARY KEY,
  siswa_id INTEGER NOT NULL REFERENCES siswa(id) ON DELETE CASCADE,
  jam_masuk TIME NOT NULL,
  jam_pulang TIME NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'disetujui', 'ditolak')),
  catatan_admin TEXT DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pengajuan_jam_kerja_siswa_id ON pengajuan_jam_kerja(siswa_id);

-- 8. notifikasi
CREATE TABLE notifikasi (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tipe VARCHAR(50) NOT NULL,
  pesan TEXT NOT NULL,
  link VARCHAR(255) DEFAULT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifikasi_user_id ON notifikasi(user_id);
