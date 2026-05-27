<?php
/**
 * Student Dashboard — ELINA
 * Clean, informative, easy-to-navigate design.
 */
require_once __DIR__ . '/../config/auth.php';
requireRole('siswa');

$db = getDB();
$pageTitle = 'Dashboard';
$siswaId = $_SESSION['siswa_id'];

// Get student info with placement & supervisor
$siswaStmt = $db->prepare("
    SELECT s.*, p.nama_perusahaan, p.alamat as alamat_pkl,
           p.tanggal_mulai, p.tanggal_selesai,
           pb.nama_lengkap as pembimbing_nama
    FROM siswa s
    LEFT JOIN penempatan p ON s.penempatan_id = p.id
    LEFT JOIN users pb ON s.pembimbing_id = pb.id
    WHERE s.id = ?
");
$siswaStmt->execute([$siswaId]);
$siswa = $siswaStmt->fetch();

$today = date('Y-m-d');

// Today's attendance
$todayPresensiStmt = $db->prepare("SELECT * FROM presensi WHERE siswa_id = ? AND tanggal = ?");
$todayPresensiStmt->execute([$siswaId, $today]);
$todayPresensi = $todayPresensiStmt->fetch();

// Total jurnal count
$totalJurnalStmt = $db->prepare("SELECT COUNT(*) FROM jurnal WHERE siswa_id = ?");
$totalJurnalStmt->execute([$siswaId]);
$totalJurnal = $totalJurnalStmt->fetchColumn();

// Total hadir this month
$totalHadirStmt = $db->prepare("SELECT COUNT(*) FROM presensi WHERE siswa_id = ? AND MONTH(tanggal) = MONTH(NOW()) AND YEAR(tanggal) = YEAR(NOW())");
$totalHadirStmt->execute([$siswaId]);
$totalHadir = $totalHadirStmt->fetchColumn();

// Recent journals (5)
$recentJurnalStmt = $db->prepare("SELECT * FROM jurnal WHERE siswa_id = ? ORDER BY tanggal DESC LIMIT 5");
$recentJurnalStmt->execute([$siswaId]);
$recentJurnal = $recentJurnalStmt->fetchAll();

// Active work schedule
$activeScheduleStmt = $db->prepare("SELECT * FROM pengajuan_jam_kerja WHERE siswa_id = ? AND status = 'disetujui' ORDER BY created_at DESC LIMIT 1");
$activeScheduleStmt->execute([$siswaId]);
$activeSchedule = $activeScheduleStmt->fetch();

// PKL progress
$progress = 0;
$daysLeft = null;
if ($siswa && $siswa['tanggal_mulai'] && $siswa['tanggal_selesai']) {
    $start = new DateTime($siswa['tanggal_mulai']);
    $end = new DateTime($siswa['tanggal_selesai']);
    $now = new DateTime();
    $totalDays = $start->diff($end)->days;
    $elapsed = $start->diff($now)->days;
    if ($now < $start)
        $progress = 0;
    elseif ($now > $end)
        $progress = 100;
    else
        $progress = min(100, round(($elapsed / max($totalDays, 1)) * 100));

    if ($now <= $end)
        $daysLeft = $now->diff($end)->days;
}

// Unread notifications
$notifStmt = $db->prepare("SELECT * FROM notifikasi WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT 5");
$notifStmt->execute([$_SESSION['user_id']]);
$unreadNotifs = $notifStmt->fetchAll();

include __DIR__ . '/../includes/header.php';
include __DIR__ . '/../includes/sidebar.php';
?>

<style>
    /* ===== Dashboard Siswa Styles ===== */
    .dash-header {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 20px 24px;
        margin-bottom: 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
    }

    .dash-header-left h2 {
        font-size: 1.45rem;
        font-weight: 800;
        color: var(--text-heading);
        letter-spacing: -0.03em;
        margin-bottom: 4px;
    }

    .dash-header-left p {
        font-size: 0.85rem;
        color: var(--text-secondary);
    }

    .placement-badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        border-radius: 8px;
        font-size: 0.82rem;
        font-weight: 600;
    }

    .placement-badge.ok {
        background: rgba(28, 57, 142, 0.09);
        color: var(--primary);
    }

    .placement-badge.warn {
        background: rgba(230, 25, 25, 0.1);
        color: var(--danger);
    }

    /* ===== Stat Cards (Combined Layout) ===== */
    .stat-table-card {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        margin-bottom: 20px;
        overflow: hidden;
    }

    .st-item {
        padding: 20px;
        display: flex;
        align-items: center;
        gap: 14px;
        border-right: 1px solid var(--border);
    }

    .st-item:last-child {
        border-right: none;
    }



    .st-icon {
        width: 46px;
        height: 46px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.3rem;
        flex-shrink: 0;
    }

    .st-item.c-blue .st-icon,
    .st-item.c-green .st-icon,
    .st-item.c-indigo .st-icon,
    .st-item.c-yellow .st-icon {
        background: transparent;
        border: 1.5px solid #78808bff;
        color: #94a3b8;
    }

    .st-val {
        font-size: 1.5rem;
        font-weight: 800;
        color: var(--text-heading);
        line-height: 1;
        letter-spacing: -0.02em;
    }

    .st-label {
        font-size: 0.72rem;
        font-weight: 600;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-top: 3px;
    }

    @media (max-width: 900px) {
        .stat-table-card {
            grid-template-columns: repeat(2, 1fr);
        }

        .st-item:nth-child(2) {
            border-right: none;
        }

        .st-item:nth-child(1),
        .st-item:nth-child(2) {
            border-bottom: 1px solid var(--border);
        }
    }

    @media (max-width: 480px) {
        .stat-table-card {
            grid-template-columns: 1fr;
            margin-bottom: 16px;
        }

        .st-item {
            border-right: none !important;
            border-bottom: 1px solid var(--border) !important;
            padding: 10px 16px;
            gap: 12px;
        }

        .st-item:last-child {
            border-bottom: none !important;
        }

        /* Shrink elements for mobile */
        .st-icon {
            width: 38px;
            height: 38px;
            font-size: 1.05rem;
            border-radius: 8px;
        }

        .st-val {
            font-size: 1.25rem !important;
        }

        .st-val.st-jam {
            font-size: 1.25rem !important;
        }

        .st-label {
            font-size: 0.68rem;
            margin-top: 1px;
        }
    }

    /* ===== Quick Actions ===== */
    .actions-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
        margin-bottom: 20px;
    }

    /* Biarkan tombol tetap 1 baris di mobile */

    .qa-card {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 18px 22px;
        border-radius: var(--radius);
        color: white;
        text-decoration: none;
        transition: transform 0.25s ease, box-shadow 0.25s ease;
        position: relative;
        overflow: hidden;
    }

    .qa-card::after {
        content: '';
        position: absolute;
        right: -20px;
        bottom: -20px;
        width: 90px;
        height: 90px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.08);
        pointer-events: none;
    }

    .qa-card:hover {
        transform: translateY(-3px);
        color: white;
    }

    .qa-card.absen-todo {
        background: linear-gradient(135deg, #b71616, #e61919);
    }

    .qa-card.absen-done {
        background: linear-gradient(135deg, #1c398e, #2e4faf);
    }

    .qa-card.jurnal {
        background: linear-gradient(135deg, #059669, #0d9f53);
    }

    .qa-icon {
        width: 44px;
        height: 44px;
        background: rgba(255, 255, 255, 0.2);
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.2rem;
        flex-shrink: 0;
    }

    .qa-text h3 {
        font-size: 1.05rem;
        font-weight: 700;
        margin: 0;
    }

    /* @media for quick action mobile */
    @media (max-width: 480px) {
        .qa-card {
            padding: 12px 14px;
            gap: 10px;
        }

        .qa-icon {
            width: 36px;
            height: 36px;
            font-size: 1rem;
            border-radius: 10px;
        }

        .qa-text h3 {
            font-size: 0.95rem;
        }
    }

    /* ===== Bottom grid ===== */
    .bottom-grid {
        display: grid;
        grid-template-columns: 1fr 360px;
        gap: 14px;
    }

    @media (max-width: 900px) {
        .bottom-grid {
            grid-template-columns: 1fr;
        }
    }

    /* ===== Notification strip ===== */
    .notif-strip {
        margin-bottom: 14px;
    }

    .notif-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        margin-bottom: 8px;
        text-decoration: none;
        color: inherit;
        transition: var(--transition-fast);
        font-size: 0.85rem;
    }

    .notif-item:hover {
        border-color: var(--primary-light);
        background: var(--bg-input);
    }

    .notif-icon {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        font-size: 0.85rem;
        border: 1.5px solid #94a3b8;
    }

    /* ===== PKL info panel ===== */
    .pkl-panel {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 20px 22px;
        height: 100%;
    }

    .pkl-panel h4 {
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-bottom: 16px;
    }

    .pkl-info-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 0;
        border-bottom: 1px solid var(--border);
    }

    .pkl-info-row:last-child {
        border-bottom: none;
    }

    .pkl-info-icon {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        background: transparent;
        border: 1.5px solid #94a3b8;
        color: #94a3b8;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.85rem;
        flex-shrink: 0;
    }

    .pkl-info-label {
        font-size: 0.73rem;
        color: var(--text-muted);
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        margin-bottom: 1px;
    }

    .pkl-info-val {
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--text-heading);
    }

    /* Progress bar */
    .progress-wrap {
        margin-top: 18px;
        padding-top: 16px;
        border-top: 1px solid var(--border);
    }

    .progress-label {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
    }

    .progress-label span:first-child {
        font-size: 0.78rem;
        color: var(--text-muted);
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
    }

    .progress-label strong {
        font-size: 1rem;
        font-weight: 800;
        color: var(--primary);
    }

    .progress-bar-bg {
        height: 8px;
        background: var(--bg-input);
        border-radius: 99px;
        overflow: hidden;
        border: 1px solid var(--border);
    }

    .progress-bar-fill {
        height: 100%;
        background: linear-gradient(90deg, var(--primary), var(--primary-light));
        border-radius: 99px;
        transition: width 1.2s cubic-bezier(0.4, 0, 0.2, 1);
    }

    /* ===== Journal list ===== */
    .journal-card {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        overflow: hidden;
    }

    .journal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        border-bottom: 1px solid var(--border);
    }

    .journal-header h4 {
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--text-heading);
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .journal-list {
        display: flex;
        flex-direction: column;
    }

    .jl-item {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 13px 20px;
        border-bottom: 1px solid var(--border);
        transition: var(--transition-fast);
    }

    .jl-item:last-child {
        border-bottom: none;
    }

    .jl-item:hover {
        background: var(--bg-input);
    }

    .jl-dot {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.9rem;
        flex-shrink: 0;
    }

    .jl-title {
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--text-heading);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .jl-date {
        font-size: 0.75rem;
        color: var(--text-muted);
        margin-top: 2px;
    }

    .empty-simple {
        padding: 36px 20px;
        text-align: center;
        color: var(--text-muted);
        font-size: 0.88rem;
    }

    .empty-simple i {
        font-size: 2rem;
        margin-bottom: 10px;
        display: block;
        opacity: 0.4;
    }
</style>

<main class="main-content">
    <?php include __DIR__ . '/../includes/topbar.php'; ?>

    <!-- ===== Notifications strip ===== -->
    <?php if (!empty($unreadNotifs)): ?>
        <div class="notif-strip animate-item">
            <?php foreach ($unreadNotifs as $notif):
                $notifMeta = match (true) {
                    str_contains($notif['pesan'], 'disetujui') => ['fas fa-check-circle', '#94a3b8', 'transparent'],
                    str_contains($notif['pesan'], 'ditolak') => ['fas fa-times-circle', '#94a3b8', 'transparent'],
                    default => ['fas fa-exclamation-circle', '#94a3b8', 'transparent']
                };
                $diff = time() - strtotime($notif['created_at']);
                $ts = $diff < 60 ? 'Baru saja' : ($diff < 3600 ? floor($diff / 60) . ' mnt lalu' : ($diff < 86400 ? floor($diff / 3600) . ' jam lalu' : formatTanggal($notif['created_at'])));
                ?>
                <a href="<?= BASE_URL . ($notif['link'] ?? '#') ?>" class="notif-item">
                    <div class="notif-icon" style="background:<?= $notifMeta[2] ?>;color:<?= $notifMeta[1] ?>;">
                        <i class="<?= $notifMeta[0] ?>"></i>
                    </div>
                    <div style="flex:1;min-width:0;">
                        <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                            <?= htmlspecialchars($notif['pesan']) ?></div>
                        <div style="font-size:.73rem;color:var(--text-muted);margin-top:2px;"><?= $ts ?></div>
                    </div>
                    <i class="fas fa-chevron-right" style="color:var(--border-light);font-size:.75rem;flex-shrink:0;"></i>
                </a>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>

    <!-- ===== Header ===== -->
    <div class="dash-header animate-item">
        <div class="dash-header-left">
            <h2>Halo, <?= htmlspecialchars(explode(' ', $user['nama_lengkap'])[0]) ?> 👋</h2>
            <p><?= date('l, d F Y') ?> &mdash; Semangat menjalani PKL hari ini!</p>
        </div>
        <?php if ($siswa && $siswa['nama_perusahaan']):
            $isPindad = stripos($siswa['nama_perusahaan'], 'pindad') !== false;
            ?>
            <div class="placement-badge ok">
                <?php if ($isPindad): ?>
                    <img src="<?= BASE_URL ?>/assets/img/logoperusahaan/pindad.png" alt="PT Pindad"
                        style="width:20px;height:20px;object-fit:contain;">
                <?php else: ?>
                    <i class="fas fa-building"></i>
                <?php endif; ?>
                <?= htmlspecialchars($siswa['nama_perusahaan']) ?>
            </div>
        <?php else: ?>
            <div class="placement-badge warn">
                <i class="fas fa-exclamation-triangle"></i>
                Belum ada penempatan PKL
            </div>
        <?php endif; ?>
    </div>

    <!-- ===== Stat cards (Combined) ===== -->
    <div class="stat-table-card animate-item">
        <!-- Status absen hari ini -->
        <div class="st-item <?= $todayPresensi ? 'c-green' : 'c-blue' ?>">
            <div class="st-icon">
                <i class="fas <?= $todayPresensi ? 'fa-check-double' : 'fa-user-clock' ?>"></i>
            </div>
            <div>
                <div class="st-val" style="<?= $todayPresensi ? 'color:var(--success)' : 'color:var(--danger)' ?>">
                    <?= $todayPresensi ? 'Sudah' : 'Belum' ?>
                </div>
                <div class="st-label">Absen Hari Ini</div>
            </div>
        </div>

        <!-- Hadir bulan ini -->
        <div class="st-item c-green">
            <div class="st-icon"><i class="fas fa-calendar-check"></i></div>
            <div>
                <div class="st-val"><?= $totalHadir ?></div>
                <div class="st-label">Hadir Bulan Ini</div>
            </div>
        </div>

        <!-- Total Jurnal -->
        <div class="st-item c-indigo">
            <div class="st-icon"><i class="fas fa-book-open"></i></div>
            <div>
                <div class="st-val"><?= $totalJurnal ?></div>
                <div class="st-label">Total Jurnal</div>
            </div>
        </div>

        <!-- Jam Kerja -->
        <div class="st-item c-yellow">
            <div class="st-icon"><i class="fas fa-clock"></i></div>
            <div>
                <?php if ($activeSchedule): ?>
                    <div class="st-val st-jam" style="font-size:1.35rem;"><?= formatJam($activeSchedule['jam_masuk']) ?>
                    </div>
                    <div class="st-label">Jam Masuk</div>
                <?php else: ?>
                    <div class="st-val st-jam" style="font-size:1.35rem;font-weight:700;">-</div>
                    <div class="st-label">Jam Kerja</div>
                <?php endif; ?>
            </div>
        </div>
    </div>

    <!-- ===== Quick Actions ===== -->
    <div class="actions-row animate-item">
        <a href="<?= BASE_URL ?>/siswa/presensi.php"
            class="qa-card <?= !$todayPresensi ? 'absen-todo' : 'absen-done' ?>">
            <div class="qa-icon">
                <i class="<?= !$todayPresensi ? 'fas fa-camera' : 'fas fa-check-double' ?>"></i>
            </div>
            <div class="qa-text">
                <h3>Absen</h3>
            </div>
        </a>

        <a href="<?= BASE_URL ?>/siswa/jurnal.php" class="qa-card jurnal">
            <div class="qa-icon">
                <i class="fas fa-pen-nib"></i>
            </div>
            <div class="qa-text">
                <h3>Tulis Jurnal</h3>
            </div>
        </a>
    </div>

    <!-- ===== Bottom grid: jurnal + PKL info ===== -->
    <div class="bottom-grid animate-item">
        <!-- Jurnal terbaru -->
        <div class="journal-card">
            <div class="journal-header">
                <h4>
                    <span
                        style="width:28px;height:28px;background:transparent;border:1.5px solid #94a3b8;color:#94a3b8;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font-size:.8rem;">
                        <i class="fas fa-list-alt"></i>
                    </span>
                    Jurnal Terbaru
                </h4>
                <a href="<?= BASE_URL ?>/siswa/jurnal.php" class="btn btn-outline btn-sm" style="border-radius:8px;">
                    Semua Jurnal
                </a>
            </div>
            <div class="journal-list">
                <?php if (empty($recentJurnal)): ?>
                    <div class="empty-simple">
                        <i class="fas fa-feather-alt"></i>
                        Belum ada jurnal yang ditulis.<br>
                        <a href="<?= BASE_URL ?>/siswa/jurnal.php" style="color:var(--primary);font-weight:600;">Tulis
                            sekarang &rarr;</a>
                    </div>
                <?php else:
                    foreach ($recentJurnal as $j):
                        $st = $j['status'];
                        $dotStyle = match ($st) {
                            'disetujui' => ['fas fa-check', 'var(--success)', 'rgba(0,184,76,.12)'],
                            'revisi' => ['fas fa-redo', '#d97706', 'rgba(245,158,11,.12)'],
                            default => ['fas fa-hourglass-half', 'var(--info)', 'rgba(59,130,246,.12)']
                        };
                        $badgeClass = match ($st) { 'disetujui' => 'badge-success', 'revisi' => 'badge-warning', default => 'badge-info'};
                        ?>
                        <div class="jl-item">
                            <div class="jl-dot" style="background:<?= $dotStyle[2] ?>;color:<?= $dotStyle[1] ?>;">
                                <i class="fas <?= $dotStyle[0] ?>"></i>
                            </div>
                            <div style="flex:1;min-width:0;">
                                <div class="jl-title"><?= htmlspecialchars($j['judul_kegiatan']) ?></div>
                                <div class="jl-date"><i class="far fa-calendar-alt"
                                        style="margin-right:4px;"></i><?= formatTanggal($j['tanggal']) ?></div>
                            </div>
                            <span class="badge <?= $badgeClass ?>" style="font-size:.68rem;"><?= ucfirst($st) ?></span>
                        </div>
                    <?php endforeach; endif; ?>
            </div>
        </div>

        <!-- PKL Info panel -->
        <div class="pkl-panel">
            <h4><i class="fas fa-briefcase" style="margin-right:6px;color:#94a3b8;"></i>Info PKL</h4>

            <?php if ($siswa && $siswa['nama_perusahaan']):
                $isPindad = stripos($siswa['nama_perusahaan'], 'pindad') !== false;
                ?>
                <div class="pkl-info-row">
                    <div class="pkl-info-icon" <?= $isPindad ? 'style="background:transparent;"' : '' ?>>
                        <?php if ($isPindad): ?>
                            <img src="<?= BASE_URL ?>/assets/img/logoperusahaan/pindad.png" alt="Logo"
                                style="width:26px;height:26px;object-fit:contain;">
                        <?php else: ?>
                            <i class="fas fa-building"></i>
                        <?php endif; ?>
                    </div>
                    <div>
                        <div class="pkl-info-label">Perusahaan</div>
                        <div class="pkl-info-val"><?= htmlspecialchars($siswa['nama_perusahaan']) ?></div>
                    </div>
                </div>

                <?php if ($siswa['pembimbing_nama']): ?>
                    <div class="pkl-info-row">
                        <div class="pkl-info-icon"><i class="fas fa-chalkboard-teacher"></i></div>
                        <div>
                            <div class="pkl-info-label">Pembimbing</div>
                            <div class="pkl-info-val"><?= htmlspecialchars($siswa['pembimbing_nama']) ?></div>
                        </div>
                    </div>
                <?php endif; ?>

                <?php if ($siswa['tanggal_mulai'] && $siswa['tanggal_selesai']): ?>
                    <div class="pkl-info-row">
                        <div class="pkl-info-icon"><i class="far fa-calendar-alt"></i></div>
                        <div>
                            <div class="pkl-info-label">Periode PKL</div>
                            <div class="pkl-info-val" style="font-size:.82rem;">
                                <?= formatTanggal($siswa['tanggal_mulai']) ?> — <?= formatTanggal($siswa['tanggal_selesai']) ?>
                            </div>
                        </div>
                    </div>
                <?php endif; ?>

                <?php if ($activeSchedule): ?>
                    <div class="pkl-info-row">
                        <div class="pkl-info-icon"><i class="fas fa-clock"></i></div>
                        <div>
                            <div class="pkl-info-label">Jam Kerja</div>
                            <div class="pkl-info-val">
                                <?= formatJam($activeSchedule['jam_masuk']) ?> &mdash;
                                <?= formatJam($activeSchedule['jam_pulang']) ?>
                            </div>
                        </div>
                    </div>
                <?php endif; ?>

                <?php if ($progress > 0): ?>
                    <div class="progress-wrap">
                        <div class="progress-label">
                            <span>Progress PKL</span>
                            <strong><?= $progress ?>%</strong>
                        </div>
                        <div class="progress-bar-bg">
                            <div class="progress-bar-fill" id="progressFill" style="width:0%"></div>
                        </div>
                        <?php if ($daysLeft !== null): ?>
                            <div style="text-align:right;margin-top:6px;font-size:.75rem;color:var(--text-muted);">
                                <?= $daysLeft > 0 ? $daysLeft . ' hari tersisa' : 'PKL telah selesai' ?>
                            </div>
                        <?php endif; ?>
                    </div>
                <?php endif; ?>

            <?php else: ?>
                <div style="text-align:center;padding:24px 0;color:var(--text-muted);">
                    <i class="fas fa-map-marker-alt"
                        style="font-size:1.8rem;margin-bottom:10px;display:block;opacity:.4;"></i>
                    <div style="font-size:.85rem;">Belum ada penempatan PKL.</div>
                    <a href="<?= BASE_URL ?>/siswa/pengajuan.php" class="btn btn-primary btn-sm"
                        style="margin-top:12px;border-radius:8px;">
                        <i class="fas fa-file-signature"></i> Ajukan PKL
                    </a>
                </div>
            <?php endif; ?>
        </div>
    </div>
</main>

<script>
    // Animate progress bar on load
    window.addEventListener('load', function () {
        var fill = document.getElementById('progressFill');
        if (fill) {
            setTimeout(function () {
                fill.style.width = '<?= $progress ?>%';
            }, 200);
        }
    });
</script>

<?php include __DIR__ . '/../includes/footer.php'; ?>