<?php
/**
 * Admin — Verifikasi Pengajuan PKL
 * Review, approve, reject, or request revision of student placement requests
 */
require_once __DIR__ . '/../config/auth.php';
requireRole('admin', 'pembimbing');

$db = getDB();
$pageTitle = 'Pengajuan PKL';

// Handle actions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';
    $pengajuanId = $_POST['pengajuan_id'] ?? 0;

    if ($action === 'review') {
        $status = $_POST['status'];
        $catatan = trim($_POST['catatan_admin'] ?? '');

        if (!in_array($status, ['disetujui', 'ditolak', 'revisi'])) {
            setFlash('danger', 'Status tidak valid.');
            redirect('/admin/pengajuan.php');
        }

        // Update pengajuan status
        $stmt = $db->prepare("
            UPDATE pengajuan_pkl SET 
                status = ?, catatan_admin = ?, reviewed_by = ?, reviewed_at = NOW()
            WHERE id = ?
        ");
        $stmt->execute([$status, $catatan, $_SESSION['user_id'], $pengajuanId]);

        // If approved, create penempatan & assign student
        if ($status === 'disetujui') {
            $pengajuan = $db->prepare("SELECT * FROM pengajuan_pkl WHERE id = ?")->execute([$pengajuanId]);
            $pengajuan = $db->prepare("SELECT * FROM pengajuan_pkl WHERE id = ?");
            $pengajuan->execute([$pengajuanId]);
            $pengajuan = $pengajuan->fetch();

            if ($pengajuan) {
                // Create penempatan record
                $stmt = $db->prepare("
                    INSERT INTO penempatan 
                    (nama_perusahaan, alamat, latitude, longitude, radius_meter, kontak_perusahaan, tanggal_mulai, tanggal_selesai)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ");
                $lat = $pengajuan['latitude'] ?: -6.20000000;
                $lng = $pengajuan['longitude'] ?: 106.84000000;
                $stmt->execute([
                    $pengajuan['nama_perusahaan'],
                    $pengajuan['alamat_perusahaan'],
                    $lat,
                    $lng,
                    50,
                    $pengajuan['no_telp_perusahaan'],
                    $pengajuan['tanggal_mulai'],
                    $pengajuan['tanggal_selesai']
                ]);
                $penempatanId = $db->lastInsertId();

                // Set old approved requests to 'mutasi' so they are not active anymore
                $db->prepare("UPDATE pengajuan_pkl SET status = 'mutasi' WHERE siswa_id = ? AND id != ? AND status = 'disetujui'")
                    ->execute([$pengajuan['siswa_id'], $pengajuanId]);

                // Also deactivate the old penempatan record
                $db->prepare("
                    UPDATE penempatan 
                    SET is_active = 0 
                    WHERE id = (SELECT penempatan_id FROM siswa WHERE id = ?)
                ")->execute([$pengajuan['siswa_id']]);


                // Assign student to penempatan
                $db->prepare("UPDATE siswa SET penempatan_id = ? WHERE id = ?")
                    ->execute([$penempatanId, $pengajuan['siswa_id']]);
            }
        }

        $statusText = match ($status) {
            'disetujui' => 'disetujui dan penempatan dibuat',
            'ditolak' => 'ditolak',
            'revisi' => 'diminta revisi'
        };

        // Send notification to student
        $siswaUser = $db->prepare("
            SELECT u.id as user_id, p.nama_perusahaan 
            FROM pengajuan_pkl p 
            JOIN siswa s ON p.siswa_id = s.id 
            JOIN users u ON s.user_id = u.id 
            WHERE p.id = ?
        ");
        $siswaUser->execute([$pengajuanId]);
        $siswaUser = $siswaUser->fetch();
        if ($siswaUser) {
            $notifPesan = match ($status) {
                'disetujui' => 'Pengajuan PKL ke "' . $siswaUser['nama_perusahaan'] . '" telah disetujui!',
                'ditolak' => 'Pengajuan PKL ke "' . $siswaUser['nama_perusahaan'] . '" ditolak.',
                'revisi' => 'Pengajuan PKL ke "' . $siswaUser['nama_perusahaan'] . '" perlu direvisi.'
            };
            addNotifikasi($siswaUser['user_id'], 'pengajuan', $notifPesan, '/siswa/pengajuan.php');
        }

        setFlash('success', "Pengajuan berhasil $statusText.");
        redirect('/admin/pengajuan.php');
    }
}

// Filters
$filterStatus = $_GET['status'] ?? '';
$filterKelas = $_GET['kelas'] ?? '';

$where = "1=1";
$params = [];

if ($filterStatus) {
    $where .= " AND p.status = ?";
    $params[] = $filterStatus;
}
if ($filterKelas) {
    $where .= " AND s.kelas = ?";
    $params[] = $filterKelas;
}

$stmt = $db->prepare("
    SELECT p.*, u.nama_lengkap as siswa_nama, u.foto as siswa_foto, s.nisn, s.kelas, s.jurusan,
           rv.nama_lengkap as reviewer_name
    FROM pengajuan_pkl p
    JOIN siswa s ON p.siswa_id = s.id
    JOIN users u ON s.user_id = u.id
    LEFT JOIN users rv ON p.reviewed_by = rv.id
    WHERE $where
    ORDER BY 
        CASE p.status WHEN 'pending' THEN 0 WHEN 'revisi' THEN 1 WHEN 'disetujui' THEN 2 ELSE 3 END,
        p.created_at DESC
");
$stmt->execute($params);
$requests = $stmt->fetchAll();

// Stats
$totalPending = $db->query("SELECT COUNT(*) FROM pengajuan_pkl WHERE status = 'pending'")->fetchColumn();
$totalDisetujui = $db->query("SELECT COUNT(*) FROM pengajuan_pkl WHERE status = 'disetujui'")->fetchColumn();
$totalDitolak = $db->query("SELECT COUNT(*) FROM pengajuan_pkl WHERE status = 'ditolak'")->fetchColumn();
$totalRevisi = $db->query("SELECT COUNT(*) FROM pengajuan_pkl WHERE status = 'revisi'")->fetchColumn();

include __DIR__ . '/../includes/header.php';
include __DIR__ . '/../includes/sidebar.php';
?>

<main class="main-content">
    <?php include __DIR__ . '/../includes/topbar.php'; ?>

    <style>
        .pj-stats { display:flex; gap:10px; margin-bottom:16px; flex-wrap:wrap; }
        .pj-stat { display:flex; align-items:center; gap:10px; padding:12px 16px; background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-sm); flex:1; min-width:130px; }
        .pj-stat-icon { width:36px; height:36px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:.95rem; flex-shrink:0; }
        .pj-stat-icon.warn { background:rgba(245,158,11,.1); color:#d97706; }
        .pj-stat-icon.ok { background:rgba(16,185,129,.1); color:#059669; }
        .pj-stat-icon.info { background:rgba(59,130,246,.1); color:#3b82f6; }
        .pj-stat-icon.bad { background:rgba(239,68,68,.1); color:#dc2626; }
        .pj-stat-val { font-size:1.25rem; font-weight:800; color:var(--text-heading); line-height:1; }
        .pj-stat-label { font-size:.68rem; color:var(--text-muted); text-transform:uppercase; letter-spacing:.04em; font-weight:600; }

        .pj-table { width:100%; border-collapse:collapse; font-size:.82rem; }
        .pj-table thead th { padding:10px 12px; text-align:left; font-size:.72rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:.04em; border-bottom:2px solid var(--border); white-space:nowrap; }
        .pj-table tbody tr { border-bottom:1px solid var(--border); transition:background .15s; }
        .pj-table tbody tr:hover { background:var(--bg-input); }
        .pj-table tbody tr.is-mutasi { opacity:.55; }
        .pj-table td { padding:10px 12px; vertical-align:middle; }

        .pj-student { display:flex; align-items:center; gap:8px; }
        .pj-avatar { width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:.75rem; font-weight:700; flex-shrink:0; color:white; background:linear-gradient(135deg,var(--primary),var(--accent)); }
        .pj-avatar img { width:32px; height:32px; border-radius:50%; object-fit:cover; }
        .pj-sname { font-weight:700; color:var(--text-heading); font-size:.84rem; line-height:1.2; white-space:nowrap; }
        .pj-smeta { font-size:.7rem; color:var(--text-muted); white-space:nowrap; }

        .pj-company { font-weight:600; color:var(--text-heading); font-size:.84rem; line-height:1.3; }
        .pj-addr { font-size:.72rem; color:var(--text-muted); max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

        .pj-docs { display:flex; gap:4px; flex-wrap:wrap; }
        .pj-doc { width:22px; height:22px; border-radius:5px; display:inline-flex; align-items:center; justify-content:center; font-size:.65rem; text-decoration:none; }
        .pj-doc.ok { background:rgba(16,185,129,.12); color:#059669; }
        .pj-doc.no { background:rgba(239,68,68,.08); color:#dc2626; }

        .pj-actions { display:flex; gap:4px; }
        .pj-date { font-size:.72rem; color:var(--text-muted); white-space:nowrap; }

        .pj-note { margin-top:4px; padding:6px 10px; background:rgba(99,102,241,.05); border-left:3px solid var(--primary); border-radius:4px; font-size:.75rem; color:var(--text-secondary); max-width:500px; }

        @media (max-width:900px) {
            .pj-table thead { display:none; }
            .pj-table tbody tr { display:block; padding:12px; margin-bottom:8px; border:1px solid var(--border); border-radius:var(--radius-sm); }
            .pj-table td { display:flex; padding:3px 0; gap:8px; align-items:center; }
            .pj-table td::before { content:attr(data-label); font-size:.68rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; min-width:70px; flex-shrink:0; }
            .pj-addr { max-width:none; white-space:normal; }
        }
    </style>

    <!-- Compact Stats -->
    <div class="pj-stats animate-item">
        <div class="pj-stat">
            <div class="pj-stat-icon warn"><i class="fas fa-clock"></i></div>
            <div><div class="pj-stat-val"><?= $totalPending ?></div><div class="pj-stat-label">Menunggu</div></div>
        </div>
        <div class="pj-stat">
            <div class="pj-stat-icon ok"><i class="fas fa-check-circle"></i></div>
            <div><div class="pj-stat-val"><?= $totalDisetujui ?></div><div class="pj-stat-label">Disetujui</div></div>
        </div>
        <div class="pj-stat">
            <div class="pj-stat-icon info"><i class="fas fa-redo"></i></div>
            <div><div class="pj-stat-val"><?= $totalRevisi ?></div><div class="pj-stat-label">Revisi</div></div>
        </div>
        <div class="pj-stat">
            <div class="pj-stat-icon bad"><i class="fas fa-times-circle"></i></div>
            <div><div class="pj-stat-val"><?= $totalDitolak ?></div><div class="pj-stat-label">Ditolak</div></div>
        </div>
    </div>

    <div class="card">
        <div class="card-header" style="flex-wrap:wrap;gap:10px;">
            <h3 class="card-title" style="font-size:.95rem;">
                <i class="fas fa-file-signature" style="margin-right:6px;color:var(--primary);"></i>Daftar Pengajuan PKL
            </h3>
            <!-- Compact Filters -->
            <form method="GET" style="display:flex;gap:8px;align-items:center;margin-left:auto;">
                <select name="status" class="form-control" style="padding:5px 10px;font-size:.78rem;min-width:120px;height:32px;" onchange="this.form.submit()">
                    <option value="">Semua Status</option>
                    <option value="pending" <?= $filterStatus === 'pending' ? 'selected' : '' ?>>Pending</option>
                    <option value="disetujui" <?= $filterStatus === 'disetujui' ? 'selected' : '' ?>>Disetujui</option>
                    <option value="revisi" <?= $filterStatus === 'revisi' ? 'selected' : '' ?>>Revisi</option>
                    <option value="ditolak" <?= $filterStatus === 'ditolak' ? 'selected' : '' ?>>Ditolak</option>
                </select>
                <select name="kelas" class="form-control" style="padding:5px 10px;font-size:.78rem;min-width:120px;height:32px;" onchange="this.form.submit()">
                    <option value="">Semua Kelas</option>
                    <option value="XII ELIN 1" <?= $filterKelas === 'XII ELIN 1' ? 'selected' : '' ?>>XII ELIN 1</option>
                    <option value="XII ELIN 2" <?= $filterKelas === 'XII ELIN 2' ? 'selected' : '' ?>>XII ELIN 2</option>
                </select>
            </form>
        </div>

        <?php if (empty($requests)): ?>
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <h3>Belum ada pengajuan</h3>
                <p>Belum ada siswa yang mengajukan penempatan PKL.</p>
            </div>
        <?php else: ?>
            <div class="table-container">
                <table class="pj-table">
                    <thead>
                        <tr>
                            <th>Siswa</th>
                            <th>Perusahaan</th>
                            <th>Periode</th>
                            <th>Berkas</th>
                            <th>Status</th>
                            <th>Diajukan</th>
                            <th style="text-align:center;">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($requests as $r):
                            $bc = match ($r['status']) {
                                'disetujui' => 'badge-success',
                                'ditolak'   => 'badge-danger',
                                'revisi'    => 'badge-warning',
                                'mutasi'    => 'badge-secondary',
                                default     => 'badge-info'
                            };
                        ?>
                        <tr class="animate-item <?= $r['status'] === 'mutasi' ? 'is-mutasi' : '' ?>">
                            <!-- Student -->
                            <td data-label="Siswa">
                                <div class="pj-student">
                                    <?php if (!empty($r['siswa_foto']) && file_exists(__DIR__ . '/../uploads/profil/' . $r['siswa_foto'])): ?>
                                        <div class="pj-avatar"><img src="<?= BASE_URL ?>/uploads/profil/<?= $r['siswa_foto'] ?>" alt=""></div>
                                    <?php else: ?>
                                        <div class="pj-avatar"><?= strtoupper(substr($r['siswa_nama'], 0, 1)) ?></div>
                                    <?php endif; ?>
                                    <div>
                                        <div class="pj-sname"><?= htmlspecialchars($r['siswa_nama']) ?></div>
                                        <div class="pj-smeta"><?= htmlspecialchars($r['kelas']) ?> · <?= htmlspecialchars($r['nisn']) ?></div>
                                    </div>
                                </div>
                            </td>

                            <!-- Company -->
                            <td data-label="Perusahaan">
                                <div class="pj-company"><?= htmlspecialchars($r['nama_perusahaan']) ?></div>
                                <div class="pj-addr" title="<?= htmlspecialchars($r['alamat_perusahaan']) ?>"><?= htmlspecialchars($r['alamat_perusahaan']) ?></div>
                                <?php if ($r['catatan_admin']): ?>
                                    <div class="pj-note">
                                        <strong>Catatan:</strong> <?= htmlspecialchars(mb_strimwidth($r['catatan_admin'], 0, 80, '...')) ?>
                                        <?php if ($r['reviewer_name']): ?>
                                            <span style="opacity:.6;">— <?= htmlspecialchars($r['reviewer_name']) ?></span>
                                        <?php endif; ?>
                                    </div>
                                <?php endif; ?>
                            </td>

                            <!-- Period -->
                            <td data-label="Periode">
                                <div class="pj-date"><?= date('d/m/y', strtotime($r['tanggal_mulai'])) ?></div>
                                <div class="pj-date">s/d <?= date('d/m/y', strtotime($r['tanggal_selesai'])) ?></div>
                            </td>

                            <!-- Documents -->
                            <td data-label="Berkas">
                                <div class="pj-docs">
                                    <?php if ($r['surat_permohonan']): ?>
                                        <a href="<?= BASE_URL ?>/assets/uploads/<?= $r['surat_permohonan'] ?>" target="_blank" class="pj-doc ok" title="Surat Permohonan"><i class="fas fa-file-alt"></i></a>
                                    <?php else: ?>
                                        <span class="pj-doc no" title="Surat Permohonan belum ada"><i class="fas fa-file-alt"></i></span>
                                    <?php endif; ?>
                                    <?php if ($r['surat_balasan']): ?>
                                        <a href="<?= BASE_URL ?>/assets/uploads/<?= $r['surat_balasan'] ?>" target="_blank" class="pj-doc ok" title="Surat Balasan"><i class="fas fa-file-contract"></i></a>
                                    <?php else: ?>
                                        <span class="pj-doc no" title="Surat Balasan belum ada"><i class="fas fa-file-contract"></i></span>
                                    <?php endif; ?>
                                    <?php if ($r['dokumen_pendukung']): ?>
                                        <a href="<?= BASE_URL ?>/assets/uploads/<?= $r['dokumen_pendukung'] ?>" target="_blank" class="pj-doc ok" title="Dokumen Pendukung"><i class="fas fa-paperclip"></i></a>
                                    <?php endif; ?>
                                </div>
                            </td>

                            <!-- Status -->
                            <td data-label="Status">
                                <span class="badge <?= $bc ?>" style="font-size:.7rem;"><?= ucfirst($r['status']) ?></span>
                            </td>

                            <!-- Date -->
                            <td data-label="Diajukan">
                                <div class="pj-date"><?= date('d/m/y', strtotime($r['created_at'])) ?></div>
                                <?php if ($r['reviewed_at']): ?>
                                    <div class="pj-date" style="color:var(--primary);">✓ <?= date('d/m/y', strtotime($r['reviewed_at'])) ?></div>
                                <?php endif; ?>
                            </td>

                            <!-- Actions -->
                            <td data-label="Aksi" style="text-align:center;">
                                <?php if ($r['status'] === 'pending' || $r['status'] === 'revisi'): ?>
                                    <div class="pj-actions" style="justify-content:center;">
                                        <button class="btn btn-success btn-sm" style="padding:4px 8px;font-size:.72rem;"
                                            onclick="openReview(<?= $r['id'] ?>, '<?= htmlspecialchars($r['siswa_nama']) ?>', '<?= htmlspecialchars($r['nama_perusahaan']) ?>', 'disetujui')"
                                            title="Setujui"><i class="fas fa-check"></i></button>
                                        <button class="btn btn-warning btn-sm" style="padding:4px 8px;font-size:.72rem;"
                                            onclick="openReview(<?= $r['id'] ?>, '<?= htmlspecialchars($r['siswa_nama']) ?>', '<?= htmlspecialchars($r['nama_perusahaan']) ?>', 'revisi')"
                                            title="Minta Revisi"><i class="fas fa-redo"></i></button>
                                        <button class="btn btn-danger btn-sm" style="padding:4px 8px;font-size:.72rem;"
                                            onclick="openReview(<?= $r['id'] ?>, '<?= htmlspecialchars($r['siswa_nama']) ?>', '<?= htmlspecialchars($r['nama_perusahaan']) ?>', 'ditolak')"
                                            title="Tolak"><i class="fas fa-times"></i></button>
                                    </div>
                                <?php else: ?>
                                    <span style="font-size:.72rem;color:var(--text-muted);">—</span>
                                <?php endif; ?>
                            </td>
                        </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        <?php endif; ?>
    </div>
</main>

<!-- Review Modal -->
<div class="modal-overlay" id="reviewModal">
    <div class="modal">
        <div class="modal-header">
            <h3 class="modal-title" id="reviewTitle">Verifikasi Pengajuan</h3>
            <button class="modal-close" onclick="closeModal('reviewModal')">&times;</button>
        </div>
        <form method="POST" action="">
            <input type="hidden" name="action" value="review">
            <input type="hidden" name="pengajuan_id" id="reviewId">
            <input type="hidden" name="status" id="reviewStatus">
            <div class="modal-body">
                <div id="reviewInfo"
                    style="margin-bottom:16px;padding:12px;background:var(--bg-input);border-radius:var(--radius-sm);font-size:.85rem;">
                </div>

                <div id="reviewWarning"
                    style="display:none;margin-bottom:16px;padding:12px;background:rgba(16,185,129,0.08);border-radius:var(--radius-sm);border:1px solid rgba(16,185,129,0.2);font-size:.85rem;color:var(--success-light);">
                    <i class="fas fa-info-circle" style="margin-right:6px;"></i>
                    Menyetujui pengajuan akan otomatis membuat data penempatan dan mengassign siswa ke lokasi tersebut.
                </div>

                <div class="form-group">
                    <label class="form-label">Catatan untuk Siswa</label>
                    <textarea name="catatan_admin" id="reviewCatatan" class="form-control" rows="4"
                        placeholder="Tambahkan catatan (wajib jika menolak atau meminta revisi)"></textarea>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline" onclick="closeModal('reviewModal')">Batal</button>
                <button type="submit" class="btn" id="reviewSubmitBtn"><i class="fas fa-check"></i> Konfirmasi</button>
            </div>
        </form>
    </div>
</div>

<script>
    function openReview(id, siswaName, perusahaan, status) {
        document.getElementById('reviewId').value = id;
        document.getElementById('reviewStatus').value = status;

        const titleMap = {
            'disetujui': '✅ Setujui Pengajuan',
            'ditolak': '❌ Tolak Pengajuan',
            'revisi': '🔄 Minta Revisi'
        };
        document.getElementById('reviewTitle').textContent = titleMap[status];

        document.getElementById('reviewInfo').innerHTML = `
        <div><strong>Siswa:</strong> ${siswaName}</div>
        <div><strong>Perusahaan:</strong> ${perusahaan}</div>
    `;

        // Show warning for approval
        document.getElementById('reviewWarning').style.display = status === 'disetujui' ? 'block' : 'none';

        // Set button style
        const btn = document.getElementById('reviewSubmitBtn');
        btn.className = 'btn ' + (status === 'disetujui' ? 'btn-success' : status === 'ditolak' ? 'btn-danger' : 'btn-warning');
        btn.innerHTML = `<i class="fas fa-check"></i> ${status === 'disetujui' ? 'Setujui' : status === 'ditolak' ? 'Tolak' : 'Minta Revisi'}`;

        // Catatan required for reject/revisi
        const catatan = document.getElementById('reviewCatatan');
        catatan.required = (status !== 'disetujui');
        catatan.placeholder = status === 'disetujui' ? 'Catatan opsional...' : 'Wajib: jelaskan alasan ' + (status === 'ditolak' ? 'penolakan' : 'revisi') + '...';
        catatan.value = '';

        openModal('reviewModal');
    }
</script>

<?php include __DIR__ . '/../includes/footer.php'; ?>