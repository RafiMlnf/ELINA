<?php
/**
 * Database Seeder for ELINA
 * Generates realistic analysis data for dashboards (Penempatan, Siswa, Presensi, Jurnal)
 */

header('Content-Type: text/plain');
require_once __DIR__ . '/config/database.php';

try {
    $db = getDB();
    
    // Set Timezone
    date_default_timezone_set('Asia/Jakarta');
    
    echo "=== ELINA DATABASE SEEDER ===\n\n";
    
    // 1. Insert/Verify Companies (Penempatan)
    echo "1. Memasukkan Data Penempatan (Perusahaan)... ";
    
    // Clean old seed companies if any (we keep existing real ones and append/update standard seed ones)
    $companies = [
        [
            'nama_perusahaan' => 'Google Indonesia',
            'alamat' => 'Pacific Century Place Tower Level 45, SCBD, Jakarta Selatan',
            'latitude' => -6.223847,
            'longitude' => 106.808077,
            'radius_meter' => 100,
            'kontak_perusahaan' => 'hrd@google.co.id',
            'tanggal_mulai' => '2026-01-05',
            'tanggal_selesai' => '2026-06-30',
            'is_active' => 1
        ],
        [
            'nama_perusahaan' => 'PT Telkom Indonesia (Witel Garut)',
            'alamat' => 'Jl. Patriot No.12, Sukagalih, Tarogong Kidul, Garut',
            'latitude' => -7.214442,
            'longitude' => 107.893112,
            'radius_meter' => 50,
            'kontak_perusahaan' => 'pak_dani@telkom.co.id',
            'tanggal_mulai' => '2026-01-05',
            'tanggal_selesai' => '2026-06-30',
            'is_active' => 1
        ],
        [
            'nama_perusahaan' => 'PT Len Industri (Persero)',
            'alamat' => 'Jl. Soekarno-Hatta No.285, Bandung',
            'latitude' => -6.943128,
            'longitude' => 107.621415,
            'radius_meter' => 120,
            'kontak_perusahaan' => 'prakerin@len.co.id',
            'tanggal_mulai' => '2026-01-05',
            'tanggal_selesai' => '2026-06-30',
            'is_active' => 1
        ],
        [
            'nama_perusahaan' => 'Diskominfo Kabupaten Garut',
            'alamat' => 'Jl. Pembangunan No.210, Sukagalih, Tarogong Kidul, Garut',
            'latitude' => -7.215582,
            'longitude' => 107.894323,
            'radius_meter' => 60,
            'kontak_perusahaan' => 'diskominfo@garutkab.go.id',
            'tanggal_mulai' => '2026-01-05',
            'tanggal_selesai' => '2026-06-30',
            'is_active' => 1
        ],
        [
            'nama_perusahaan' => 'Shopee Indonesia (Tech Hub)',
            'alamat' => 'Sopo Del Office Tower, Mega Kuningan, Jakarta Selatan',
            'latitude' => -6.228941,
            'longitude' => 106.827101,
            'radius_meter' => 100,
            'kontak_perusahaan' => 'career@shopee.co.id',
            'tanggal_mulai' => '2026-01-05',
            'tanggal_selesai' => '2026-06-30',
            'is_active' => 1
        ]
    ];
    
    $companyIds = [];
    $stmt = $db->prepare("
        INSERT INTO penempatan (nama_perusahaan, alamat, latitude, longitude, radius_meter, kontak_perusahaan, tanggal_mulai, tanggal_selesai, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    
    foreach ($companies as $c) {
        // Check if already exists
        $check = $db->prepare("SELECT id FROM penempatan WHERE nama_perusahaan = ?");
        $check->execute([$c['nama_perusahaan']]);
        $existing = $check->fetch();
        if ($existing) {
            $companyIds[] = $existing['id'];
        } else {
            $stmt->execute([
                $c['nama_perusahaan'],
                $c['alamat'],
                $c['latitude'],
                $c['longitude'],
                $c['radius_meter'],
                $c['kontak_perusahaan'],
                $c['tanggal_mulai'],
                $c['tanggal_selesai'],
                $c['is_active']
            ]);
            $companyIds[] = $db->lastInsertId();
        }
    }
    echo "DONE (" . count($companyIds) . " perusahaan terdaftar)\n";
    
    // 2. Insert Students (Siswa and their corresponding User accounts)
    echo "2. Memasukkan Akun Siswa Palsu... ";
    $siswaData = [
        [
            'username' => 'andiwijaya',
            'nama' => 'Andi Wijaya',
            'nisn' => '0061234501',
            'kelas' => 'XII RPL 1',
            'jurusan' => 'Rekayasa Perangkat Lunak',
            'penempatan' => $companyIds[0], // Google
            'email' => 'andi@student.smkn2garut.sch.id'
        ],
        [
            'username' => 'budirahardian',
            'nama' => 'Budi Rahardian',
            'nisn' => '0061234502',
            'kelas' => 'XII TKJ 2',
            'jurusan' => 'Teknik Komputer dan Jaringan',
            'penempatan' => $companyIds[1], // Telkom
            'email' => 'budi.rahardian@student.smkn2garut.sch.id'
        ],
        [
            'username' => 'citrakirana',
            'nama' => 'Citra Kirana',
            'nisn' => '0061234503',
            'kelas' => 'XII RPL 2',
            'jurusan' => 'Rekayasa Perangkat Lunak',
            'penempatan' => $companyIds[2], // PT Len
            'email' => 'citra@student.smkn2garut.sch.id'
        ],
        [
            'username' => 'diansastrowardoyo',
            'nama' => 'Dian Sastro',
            'nisn' => '0061234504',
            'kelas' => 'XII MM 1',
            'jurusan' => 'Multimedia',
            'penempatan' => $companyIds[3], // Diskominfo
            'email' => 'dian@student.smkn2garut.sch.id'
        ],
        [
            'username' => 'ekoprasetyo',
            'nama' => 'Eko Prasetyo',
            'nisn' => '0061234505',
            'kelas' => 'XII RPL 1',
            'jurusan' => 'Rekayasa Perangkat Lunak',
            'penempatan' => $companyIds[4], // Shopee
            'email' => 'eko@student.smkn2garut.sch.id'
        ],
        [
            'username' => 'fajarbustomi',
            'nama' => 'Fajar Bustomi',
            'nisn' => '0061234506',
            'kelas' => 'XII TKJ 1',
            'jurusan' => 'Teknik Komputer dan Jaringan',
            'penempatan' => $companyIds[1], // Telkom
            'email' => 'fajar@student.smkn2garut.sch.id'
        ]
    ];
    
    $siswaIds = []; // Stores table `siswa`.id
    $pembimbingId = 2; // Pak Budi Santoso, S.Pd
    
    $userInsert = $db->prepare("
        INSERT INTO users (username, password, nama_lengkap, email, role, is_active)
        VALUES (?, ?, ?, ?, 'siswa', 1)
    ");
    
    $siswaInsert = $db->prepare("
        INSERT INTO siswa (user_id, nisn, kelas, jurusan, no_hp, penempatan_id, pembimbing_id, alamat_rumah)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    
    foreach ($siswaData as $s) {
        // Check if user already exists
        $userCheck = $db->prepare("SELECT id FROM users WHERE username = ?");
        $userCheck->execute([$s['username']]);
        $user = $userCheck->fetch();
        
        $userId = null;
        if ($user) {
            $userId = $user['id'];
        } else {
            $hashedPass = password_hash('password', PASSWORD_DEFAULT);
            $userInsert->execute([
                $s['username'],
                $hashedPass,
                $s['nama'],
                $s['email']
            ]);
            $userId = $db->lastInsertId();
        }
        
        // Check if student profile exists
        $siswaCheck = $db->prepare("SELECT id FROM siswa WHERE user_id = ?");
        $siswaCheck->execute([$userId]);
        $siswaProfile = $siswaCheck->fetch();
        
        if ($siswaProfile) {
            $siswaIds[] = $siswaProfile['id'];
            // Update placement and pembimbing just in case
            $db->prepare("UPDATE siswa SET penempatan_id = ?, pembimbing_id = ? WHERE id = ?")
               ->execute([$s['penempatan'], $pembimbingId, $siswaProfile['id']]);
        } else {
            $noHp = '0812' . rand(10000000, 99999999);
            $alamat = 'Garut, Jawa Barat';
            $siswaInsert->execute([
                $userId,
                $s['nisn'],
                $s['kelas'],
                $s['jurusan'],
                $noHp,
                $s['penempatan'],
                $pembimbingId,
                $alamat
            ]);
            $siswaIds[] = $db->lastInsertId();
        }
    }
    echo "DONE (" . count($siswaIds) . " siswa terdaftar)\n";
    
    // 3. Generate Attendance (Presensi) & Journal (Jurnal) for the last 15 days
    echo "3. Membuat Data Riwayat Absensi & Jurnal Harian (15 Hari ke belakang)... ";
    
    // Delete old seed presensi and journals for these specific seed students to avoid duplicates on re-runs
    $siswaIdsPlaceholder = implode(',', array_map('intval', $siswaIds));
    $db->exec("DELETE FROM presensi WHERE siswa_id IN ($siswaIdsPlaceholder)");
    $db->exec("DELETE FROM jurnal WHERE siswa_id IN ($siswaIdsPlaceholder)");
    
    $journalTasks = [
        'Rekayasa Perangkat Lunak' => [
            ['Mendesain antarmuka dashboard utama menggunakan Figma', 'Membuat wireframe, styling token, dan alignment grid.'],
            ['Slicing layout frontend menggunakan HTML, CSS, dan Tailwind CSS', 'Memastikan responsivitas layout serta interaktivitas hover.'],
            ['Membuat database schema dan migrasi tabel user & penempatan', 'Membuat DDL, indexing, serta penataan foreign keys.'],
            ['Menulis REST API untuk otentikasi login berbasis JWT', 'Implementasi token, login validation, dan session management.'],
            ['Melakukan bug fixing pada modul penginputan absensi GPS', 'Menyelaraskan parsing koordinat float/decimal.'],
            ['Mengintegrasikan API Peta Leaflet.js di sisi client', 'Membaca titik koordinat kantor dan batas radius presensi.'],
            ['Membuat fitur export laporan harian dalam format Excel & PDF', 'Menggunakan library PhpSpreadsheet dan Dompdf.'],
            ['Melakukan debugging performa query database dengan indexing', 'Mengurangi waktu eksekusi query JOIN siswa.'],
            ['Membuat unit testing sederhana untuk login validation', 'Memastikan validasi error message berjalan baik.'],
            ['Mengimplementasikan Dark Mode menggunakan Tailwind CSS', 'Menambahkan dark class config dan local storage preference.'],
            ['Refactoring modularization class PHP Database Connection', 'Mengoptimalkan konsep singleton PDO connection.'],
            ['Membuat Service Worker offline caching untuk assets PWA', 'Mengkonfigurasi sw.js untuk offline-first page loading.']
        ],
        'Teknik Komputer dan Jaringan' => [
            ['Konfigurasi Mikrotik Routerboard untuk DHCP Server', 'Setting IP address, network range, lease time, dan DNS resolver.'],
            ['Pemasangan kabel UTP tipe Straight dan Crossover', 'Crimping RJ45 dan melakukan testing kontinuitas LAN Tester.'],
            ['Setting Access Point UniFi untuk hotspot siswa', 'Setting SSID, security WPA2, bandwidth limiter per user.'],
            ['Instalasi server Linux Debian 11 di VirtualBox', 'Konfigurasi IP static, SSH Server, dan pengenalan terminal.'],
            ['Melakukan monitoring trafik jaringan lokal menggunakan Wireshark', 'Analisis ARP packet broadcast dan HTTP request header.'],
            ['Konfigurasi Routing Dinamis OSPF pada 3 router', 'Setting area backbone, network statement, cost interface.'],
            ['Pemasangan dan konfigurasi switch manageable Cisco', 'Setting VLAN ID, port access, trunking uplink.'],
            ['Melakukan troubleshoot koneksi LAN terputus', 'Pengecekan fisik, port status, ARP table, serta ping testing.'],
            ['Setting firewall Mikrotik untuk filter port & domain', 'Membuat address-list blocking malware IP.'],
            ['Penyusunan server rack dan penataan kabel (Cable Management)', 'Menggunakan cable tray, label tagging, patch panel.'],
            ['Backup konfigurasi Router & Switch secara berkala', 'Ekspor berkas .rsc Mikrotik dan startup-config Cisco.']
        ],
        'Multimedia' => [
            ['Membuat storyboard video iklan layanan masyarakat', 'Penentuan script, scene, angle kamera, serta visual asset.'],
            ['Pengambilan video dokumentasi aktivitas perusahaan', 'Setting exposure, frame rate, lighting 3 point.'],
            ['Editing video menggunakan Adobe Premiere Pro', 'Slicing footage, transisi smooth, color grading dasar.'],
            ['Mendesain feed Instagram promosi program Prakerin', 'Penataan tipografi, color pallete, branding assets.'],
            ['Membuat animasi 2D intro video logo perusahaan', 'Setting keyframe, easing, masking path.'],
            ['Melakukan perekaman suara voice over video profil', 'Menghilangkan noise audio dengan Adobe Audition.'],
            ['Mendesain brosur cetak tri-fold profil perusahaan', 'Setting layout, margin bleed cetak, resolusi 300 DPI.'],
            ['Fotografi produk katalog layanan IT perusahaan', 'Setting kamera DSLR manual, focal length, bokeh.'],
            ['Membuat aset ilustrasi vector menggunakan Illustrator', 'Menggunakan pen tool, shape builder, blending.'],
            ['Penyusunan laporan visual evaluasi program kreatif', 'Penataan infografis grafik pencapaian divisi.']
        ]
    ];
    
    $presensiStmt = $db->prepare("
        INSERT INTO presensi (siswa_id, tanggal, jam_masuk, jam_keluar, lat_masuk, lng_masuk, lat_keluar, lng_keluar, jarak_masuk, jarak_keluar, status, keterangan)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    
    $jurnalStmt = $db->prepare("
        INSERT INTO jurnal (siswa_id, tanggal, judul_kegiatan, deskripsi_kegiatan, status, catatan_pembimbing)
        VALUES (?, ?, ?, ?, ?, ?)
    ");
    
    $presensiCount = 0;
    $jurnalCount = 0;
    
    // Generate dates: 15 days back to today
    for ($day = 15; $day >= 0; $day--) {
        $timestamp = strtotime("-$day days");
        $dayOfWeek = date('N', $timestamp);
        
        // Skip Sundays (Prakerin usually Saturday is off, let's skip Saturdays too! Day 6 and 7)
        if ($dayOfWeek == 6 || $dayOfWeek == 7) {
            continue;
        }
        
        $dateStr = date('Y-m-d', $timestamp);
        
        // Loop students
        foreach ($siswaIds as $index => $siswaId) {
            $dataSiswa = $siswaData[$index];
            $major = $dataSiswa['jurusan'];
            
            // 85% chance present, 5% sick, 5% permitted, 5% alpha
            $rand = rand(1, 100);
            
            if ($rand <= 85) {
                // HADIR
                $status = 'hadir';
                
                // Check in between 07:00 and 07:55
                $masukHour = 7;
                $masukMin = rand(0, 55);
                $jamMasuk = sprintf("%02d:%02d:%02d", $masukHour, $masukMin, rand(0, 59));
                
                // Check out between 16:00 and 17:30
                $keluarHour = rand(16, 17);
                $keluarMin = rand(0, 59);
                if ($keluarHour == 17) $keluarMin = rand(0, 30);
                $jamKeluar = sprintf("%02d:%02d:%02d", $keluarHour, $keluarMin, rand(0, 59));
                
                // Coordinate randomized inside 15-meter radius (placement coords)
                // Get placement coordinates
                $compIndex = array_search($dataSiswa['penempatan'], $companyIds);
                $compCoords = $companies[$compIndex];
                
                // Add minor noise to coords (approx 10-20 meters)
                $latOffset = (rand(-100, 100) / 1000000);
                $lngOffset = (rand(-100, 100) / 1000000);
                $latIn = $compCoords['latitude'] + $latOffset;
                $lngIn = $compCoords['longitude'] + $lngOffset;
                
                $latOutOffset = (rand(-100, 100) / 1000000);
                $lngOutOffset = (rand(-100, 100) / 1000000);
                $latOut = $compCoords['latitude'] + $latOutOffset;
                $lngOut = $compCoords['longitude'] + $lngOutOffset;
                
                $jarakIn = rand(5, 25);
                $jarakOut = rand(5, 25);
                
                $keterangan = 'Presensi otomatis berbasis lokasi GPS (radius aman)';
                
                $presensiStmt->execute([
                    $siswaId, $dateStr, $jamMasuk, $jamKeluar, 
                    $latIn, $lngIn, $latOut, $lngOut, 
                    $jarakIn, $jarakOut, $status, $keterangan
                ]);
                $presensiCount++;
                
                // Create Journal for present days
                $majorTasks = $journalTasks[$major] ?? $journalTasks['Rekayasa Perangkat Lunak'];
                // Pick a task pseudo-randomly based on day offset to avoid duplicate journal entries for the same student
                $taskIndex = ($day + $siswaId) % count($majorTasks);
                $task = $majorTasks[$taskIndex];
                
                // Status journal: 70% disetujui, 20% pending, 10% revisi
                $jStatRand = rand(1, 100);
                $jStatus = 'pending';
                $catatan = null;
                
                if ($jStatRand <= 70) {
                    $jStatus = 'disetujui';
                    $catatan = 'Laporan kerja harian sudah sangat baik dan sesuai arahan.';
                } elseif ($jStatRand <= 90) {
                    $jStatus = 'pending';
                } else {
                    $jStatus = 'revisi';
                    $catatan = 'Mohon sertakan penjelasan lebih detail pada implementasi modul.';
                }
                
                $jurnalStmt->execute([
                    $siswaId, $dateStr, $task[0], $task[1], $jStatus, $catatan
                ]);
                $jurnalCount++;
                
            } elseif ($rand <= 90) {
                // SAKIT
                $status = 'sakit';
                $keterangan = 'Sakit demam, surat keterangan dokter diupload ke sistem.';
                $presensiStmt->execute([
                    $siswaId, $dateStr, null, null, 
                    null, null, null, null, 
                    null, null, $status, $keterangan
                ]);
                $presensiCount++;
            } elseif ($rand <= 95) {
                // IZIN
                $status = 'izin';
                $keterangan = 'Izin keperluan keluarga (menghadiri pernikahan kakak kandung).';
                $presensiStmt->execute([
                    $siswaId, $dateStr, null, null, 
                    null, null, null, null, 
                    null, null, $status, $keterangan
                ]);
                $presensiCount++;
            } else {
                // ALPHA
                $status = 'alpha';
                $keterangan = 'Tidak ada keterangan presensi (alpha).';
                $presensiStmt->execute([
                    $siswaId, $dateStr, null, null, 
                    null, null, null, null, 
                    null, null, $status, $keterangan
                ]);
                $presensiCount++;
            }
        }
    }
    
    echo "DONE ($presensiCount presensi, $jurnalCount jurnal terbuat)\n\n";
    echo "=== PROSES SEEDING BERHASIL! ===\n";
    echo "Siswa baru sekarang dapat login menggunakan username masing-masing (misal: 'andiwijaya') dengan password: 'password'\n";
    echo "Seluruh data riwayat presensi dan jurnal yang realistis siap untuk dianalisis di dashboard Guru / Admin!\n";

} catch (Exception $e) {
    echo "\nFATAL ERROR: " . $e->getMessage() . "\n";
}
