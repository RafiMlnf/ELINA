# ELINA — Sistem Monitoring Prakerin SMKN 2 Garut

Aplikasi web monitoring kegiatan Praktek Kerja Industri (Prakerin/PKL) siswa jurusan **Elektronika Industri** di **SMKN 2 Garut**. Proyek ini telah dimigrasi penuh ke **Next.js (Frontend)**, **Express.js (Backend)**, dan **PostgreSQL 18**.

## Struktur Proyek

```text
ELINA/
├── .env                    # Konfigurasi environment root
├── .env.example
├── package.json            # Script monorepo (dev:backend, dev:frontend, build)
├── backend/                # Express.js REST API + PostgreSQL
│   ├── .env                # Konfigurasi environment backend
│   ├── .env.example
│   ├── database/
│   │   ├── schema.sql      # Skema tabel PostgreSQL
│   │   └── seed.sql        # Data migrasi dari MySQL
│   ├── uploads/            # File upload (profil, presensi, jurnal, pengajuan)
│   └── src/
│       ├── index.js
│       ├── config/db.js
│       ├── middleware/
│       ├── routes/
│       └── utils/
└── frontend/               # Next.js 15 (App Router) + Tailwind CSS
    ├── .env                # Konfigurasi environment frontend
    ├── .env.example
    ├── public/img/
    └── src/
        ├── app/
        ├── components/
        └── lib/
```

## Menjalankan Aplikasi

1. **Pastikan PostgreSQL 18 aktif** dengan database `pkltracker_elina` (sudah di-import dari `backend/database/schema.sql` dan `backend/database/seed.sql`).
2. **Jalankan Backend (port 5000)**:
   ```bash
   npm run dev:backend
   ```
3. **Jalankan Frontend (port 3000)** di terminal terpisah:
   ```bash
   npm run dev:frontend
   ```
4. Buka browser ke `http://localhost:3000`:
   - **Portal Siswa**: `http://localhost:3000/login`
   - **Portal Admin / Pembimbing**: `http://localhost:3000/admin/login`
