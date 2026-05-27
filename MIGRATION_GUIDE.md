# Panduan Migrasi & Integrasi Tailwind CSS — ELINA 🚀

Selamat! Proyek **ELINA** (Sistem Monitoring Prakerin SMKN 2 Garut) telah berhasil dikonfigurasi dan dimigrasikan untuk menggunakan **Tailwind CSS v3**. Integrasi ini dilakukan secara profesional dengan membangun **build pipeline** berbasis Node.js yang memindai semua file PHP secara dinamis dan menghasilkan stylesheet yang super ringan dan dioptimalkan untuk performa tinggi.

---

## 📋 Ringkasan Pekerjaan Migrasi yang Telah Selesai
Kami telah melakukan langkah-masing migrasi berikut untuk memastikan kesiapan 100%:
1. **Node.js Initialization (`package.json`)**: Menginisialisasi proyek Node.js lokal di root workspace.
2. **Tailwind CSS v3 & Autoprefixer Installation**: Memasang Tailwind v3 yang stabil serta Autoprefixer guna memastikan kompatibilitas CSS di seluruh peramban.
3. **Design System Token Mapping (`tailwind.config.js`)**: Memetakan seluruh variabel/token desain asli Anda dari `style.css` (seperti warna primer, sekunder, netral, border radius, bayangan, serta animasi melayang) ke dalam konfigurasi Tailwind CSS.
4. **Tailwind Directives Setup (`tailwind-input.css`)**: Membuat file input utama di `assets/css/tailwind-input.css`.
5. **Compilation Scripts**: Menambahkan skrip `build` dan `watch` ke dalam `package.json`.
6. **Global Style Inclusions**:
   - Menghubungkan file `tailwind.css` yang terkompilasi di `includes/header.php`.
   - Mengintegrasikan Tailwind CSS di halaman login siswa (`auth/login.php`) dan login guru (`admin/login.php`).
   - Mendaftarkan file `tailwind.css` ke dalam caching daftar Service Worker offline di `sw.js` dan menaikkan versi cache menjadi `elina-pwa-v4`.
7. **Complete Page Migration (100% Tailwind)**:
   - **`auth/login.php`** (Login Siswa): Sepenuhnya bersih dari tag `<style>` khusus, migrasi total ke utility class Tailwind yang responsif dan beranimasi modern.
   - **`admin/login.php`** (Login Guru/Pembimbing): Migrasi total ke utility class Tailwind dengan mempertahankan semua fungsionalitas dan logika otentikasi PHP.

---

## 🛠️ Alur Kerja Pengembangan Lokal (How to Run)

Karena aplikasi Anda berjalan di atas **XAMPP (Apache/PHP)**, Anda cukup menjalankan proses kompilasi Tailwind di terminal workspace Anda. Tailwind akan secara otomatis memantau setiap perubahan di file `.php` Anda dan mengompilasi CSS baru secara langsung!

### 1. Menjalankan Mode Pemantau Perubahan (Development Watcher)
Jalankan perintah berikut di terminal Anda untuk mengaktifkan **Tailwind Watcher**:
```bash
npm run watch
```
*Watcher ini akan berjalan di latar belakang. Setiap kali Anda menambahkan class Tailwind baru di file PHP Anda, Tailwind akan mendeteksi dan menambahkannya ke file `assets/css/tailwind.css` dalam hitungan milidetik!*

### 2. Membangun CSS untuk Produksi (Production Build)
Ketika Anda siap merilis aplikasi ke server produksi atau mengunggah ke GitHub, buat berkas CSS yang telah diminimalisasi secara penuh dengan perintah:
```bash
npm run build
```

---

## 🎨 Pemetaan Token Desain Asli ke Class Tailwind

Kami telah memetakan sistem desain Anda yang ada di `assets/css/style.css` ke dalam berkas `tailwind.config.js`. Anda dapat langsung menggunakan kelas-kelas berikut secara instan:

### 1. Warna (Colors)
| Token Asli CSS | Warna Hex | Utility Class Tailwind | Contoh Penggunaan |
| :--- | :--- | :--- | :--- |
| `--primary` | `#1c398e` | `bg-primary` / `text-primary` | `<div class="bg-primary text-white">` |
| `--primary-light` | `#2e4faf` | `bg-primary-light` / `text-primary-light` | `<span class="text-primary-light">` |
| `--primary-dark` | `#142a6b` | `bg-primary-dark` | `<button class="bg-primary hover:bg-primary-dark">` |
| `--accent` | `#06b6d4` | `bg-accent` / `text-accent` | `<div class="border-accent">` |
| `--success` | `#00b84c` | `bg-success` / `text-success` | `<span class="text-success">Sudah Absen</span>` |
| `--warning` | `#ffcc00` | `bg-warning` / `text-warning` | `<div class="bg-warning text-black">` |
| `--danger` | `#e61919` | `bg-danger` / `text-danger` | `<div class="bg-danger">` |
| `--bg-body` | `#f8fafc` | `bg-neutral-bg` | `<body class="bg-neutral-bg">` |
| `--text` | `#334155` | `text-neutral-text` | `<p class="text-neutral-text">` |
| `--text-secondary`| `#64748b` | `text-neutral-text-secondary` | `<p class="text-neutral-text-secondary">` |
| `--text-heading` | `#0f172a` | `text-neutral-text-heading` | `<h1 class="text-neutral-text-heading">` |

### 2. Batas Sudut (Border Radius)
- `var(--radius)` (12px) ➔ **`rounded-xl`** (atau kelas default `rounded` yang telah disesuaikan)
- `var(--radius-sm)` (8px) ➔ **`rounded-lg`** (atau `rounded-sm` yang disesuaikan)
- `var(--radius-lg)` (16px) ➔ **`rounded-2xl`** (atau `rounded-lg` yang disesuaikan)

### 3. Bayangan (Box Shadows)
- `var(--shadow-sm)` ➔ **`shadow-sm`**
- `var(--shadow-md)` ➔ **`shadow-md`**
- `var(--shadow-lg)` ➔ **`shadow-lg`**
- `var(--shadow-glow)` ➔ **`shadow-glow`** (Bayangan bersinar premium ungu indigo!)

### 4. Animasi Melayang Khas ELINA (Animations)
- Animasi melayang melingkar di panel latar belakang login:
  - Lingkaran 1 ➔ **`animate-float`** (kecepatan 15s)
  - Lingkaran 2 ➔ **`animate-float-reverse`** (kecepatan 18s, berbalik arah)
  - Lingkaran 3 ➔ **`animate-float-slow`** (kecepatan 20s)

---

## 📈 Panduan Langkah demi Langkah Migrasi Halaman Lain (Progressive Migration)

Karena Tailwind CSS diimpor **berdampingan** dengan `style.css` yang sudah ada, aplikasi Anda **tidak akan rusak**. Anda dapat memigrasikan halaman dashboard Anda secara bertahap tanpa rasa takut.

Berikut adalah taktik praktis saat memigrasikan halaman dashboard seperti `siswa/index.php` or `admin/siswa.php`:

### Langkah 1: Hapus Tag `<style>` Bertahap
Buka file PHP (misalnya `siswa/index.php`). Alih-alih menulis CSS baru di dalam blok `<style>`, Anda bisa langsung menghapus aturan-aturan CSS custom satu-persatu dan menggantinya dengan utility class Tailwind di HTML/PHP-nya.

### Langkah 2: Konversi Layout Grid & Flexbox
Struktur tata letak Anda yang rumit dapat dikonversi dengan sangat mudah:
```html
<!-- Sebelum: Menggunakan class kustom di style.css -->
<div class="stats-grid">
    <div class="stat-card primary">
        ...
    </div>
</div>

<!-- Sesudah: Menggunakan Tailwind grid murni yang sepenuhnya responsif -->
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-7">
    <div class="bg-white border border-neutral-border rounded-xl p-6 relative overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md before:absolute before:top-0 before:left-0 before:w-full before:h-[3px] before:bg-gradient-to-r before:from-primary before:to-primary-light">
        ...
    </div>
</div>
```

### Langkah 3: Konversi Form dan Tombol
```html
<!-- Input Form Kustom -->
<input type="text" class="w-full px-4 py-2.5 bg-neutral-input border border-neutral-border rounded-lg text-neutral-text transition-all outline-none focus:border-primary focus:bg-white focus:shadow-[0_0_0_3px_rgba(28,57,142,0.1)]">

<!-- Tombol Primer dengan bayangan glow -->
<button class="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all">
    <i class="fas fa-save"></i> Simpan Data
</button>
```

---

## 💡 Tips & Trik Pengembangan
1. **Lupa Class Tailwind?** Gunakan extension *Tailwind CSS IntelliSense* di VS Code atau IDE favorit Anda untuk autocomplete class yang instan beserta nilai pixel aslinya saat Anda mengetik.
2. **Kustomisasi CSS Tambahan**: Jika Anda butuh menulis CSS kustom yang tidak ada di Tailwind, disarankan untuk menambahkannya di berkas `assets/css/tailwind-input.css` di bawah directive `@tailwind utilities;` menggunakan aturan `@layer utilities` atau CSS biasa. Tailwind akan mengompilasinya menjadi satu berkas `tailwind.css` yang rapi!

*Selamat berkarya dan nikmati kemudahan mendesain UI premium, responsif, dan konsisten menggunakan Tailwind CSS di ELINA!* 🛠️✨
