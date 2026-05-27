<?php
/**
 * Student — Pengajuan Penempatan PKL
 * Submit placement requests with company documents + location
 */
require_once __DIR__ . '/../config/auth.php';
requireRole('siswa');

$db = getDB();
$pageTitle = 'Pengajuan PKL';
$siswaId = $_SESSION['siswa_id'];


// Handle form submissions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    if ($action === 'submit') {
        // Upload documents
        $suratPermohonan = null;
        $suratBalasan = null;
        $dokPendukung = null;

        if (isset($_FILES['surat_permohonan']) && $_FILES['surat_permohonan']['error'] === UPLOAD_ERR_OK) {
            $suratPermohonan = uploadFile($_FILES['surat_permohonan'], 'pengajuan');
        }
        if (isset($_FILES['surat_balasan']) && $_FILES['surat_balasan']['error'] === UPLOAD_ERR_OK) {
            $suratBalasan = uploadFile($_FILES['surat_balasan'], 'pengajuan');
        }
        if (isset($_FILES['dokumen_pendukung']) && $_FILES['dokumen_pendukung']['error'] === UPLOAD_ERR_OK) {
            $dokPendukung = uploadFile($_FILES['dokumen_pendukung'], 'pengajuan');
        }

        $lat = (float) ($_POST['latitude'] ?? 0);
        $lng = (float) ($_POST['longitude'] ?? 0);

        $stmt = $db->prepare("
            INSERT INTO pengajuan_pkl 
            (siswa_id, nama_perusahaan, alamat_perusahaan, bidang_usaha, nama_pimpinan, 
             no_telp_perusahaan, email_perusahaan, latitude, longitude, tanggal_mulai, tanggal_selesai,
             surat_permohonan, surat_balasan, dokumen_pendukung)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $siswaId,
            trim($_POST['nama_perusahaan']),
            trim($_POST['alamat_perusahaan']),
            trim($_POST['bidang_usaha'] ?? ''),
            trim($_POST['nama_pimpinan'] ?? ''),
            trim($_POST['no_telp_perusahaan'] ?? ''),
            trim($_POST['email_perusahaan'] ?? ''),
            $lat ?: null,
            $lng ?: null,
            $_POST['tanggal_mulai'],
            $_POST['tanggal_selesai'],
            $suratPermohonan,
            $suratBalasan,
            $dokPendukung
        ]);

        setFlash('success', 'Pengajuan berhasil dikirim! Tunggu verifikasi guru/pengarah.');
        redirect('/siswa/pengajuan.php');
    }

    if ($action === 'edit') {
        $id = $_POST['pengajuan_id'];

        // Verify ownership & status
        $check = $db->prepare("SELECT * FROM pengajuan_pkl WHERE id = ? AND siswa_id = ? AND status IN ('pending', 'revisi')");
        $check->execute([$id, $siswaId]);
        if (!$check->fetch()) {
            setFlash('danger', 'Pengajuan tidak dapat diedit.');
            redirect('/siswa/pengajuan.php');
        }

        // Handle file updates
        $suratPermohonan = $_POST['existing_surat_permohonan'] ?? null;
        $suratBalasan = $_POST['existing_surat_balasan'] ?? null;
        $dokPendukung = $_POST['existing_dokumen_pendukung'] ?? null;

        if (isset($_FILES['surat_permohonan']) && $_FILES['surat_permohonan']['error'] === UPLOAD_ERR_OK) {
            $suratPermohonan = uploadFile($_FILES['surat_permohonan'], 'pengajuan');
        }
        if (isset($_FILES['surat_balasan']) && $_FILES['surat_balasan']['error'] === UPLOAD_ERR_OK) {
            $suratBalasan = uploadFile($_FILES['surat_balasan'], 'pengajuan');
        }
        if (isset($_FILES['dokumen_pendukung']) && $_FILES['dokumen_pendukung']['error'] === UPLOAD_ERR_OK) {
            $dokPendukung = uploadFile($_FILES['dokumen_pendukung'], 'pengajuan');
        }

        $lat = (float) ($_POST['latitude'] ?? 0);
        $lng = (float) ($_POST['longitude'] ?? 0);

        $stmt = $db->prepare("
            UPDATE pengajuan_pkl SET 
                nama_perusahaan = ?, alamat_perusahaan = ?, bidang_usaha = ?, 
                nama_pimpinan = ?, no_telp_perusahaan = ?, email_perusahaan = ?,
                latitude = ?, longitude = ?,
                tanggal_mulai = ?, tanggal_selesai = ?,
                surat_permohonan = ?, surat_balasan = ?, dokumen_pendukung = ?,
                status = 'pending', catatan_admin = NULL
            WHERE id = ? AND siswa_id = ?
        ");
        $stmt->execute([
            trim($_POST['nama_perusahaan']),
            trim($_POST['alamat_perusahaan']),
            trim($_POST['bidang_usaha'] ?? ''),
            trim($_POST['nama_pimpinan'] ?? ''),
            trim($_POST['no_telp_perusahaan'] ?? ''),
            trim($_POST['email_perusahaan'] ?? ''),
            $lat ?: null,
            $lng ?: null,
            $_POST['tanggal_mulai'],
            $_POST['tanggal_selesai'],
            $suratPermohonan,
            $suratBalasan,
            $dokPendukung,
            $id,
            $siswaId
        ]);

        setFlash('success', 'Pengajuan berhasil diperbarui.');
        redirect('/siswa/pengajuan.php');
    }

    if ($action === 'delete') {
        $db->prepare("DELETE FROM pengajuan_pkl WHERE id = ? AND siswa_id = ? AND status IN ('pending', 'revisi')")
            ->execute([$_POST['pengajuan_id'], $siswaId]);
        setFlash('success', 'Pengajuan berhasil dihapus.');
        redirect('/siswa/pengajuan.php');
    }
}

// Fetch all requests
$requests = $db->prepare("
    SELECT p.*, u.nama_lengkap as reviewer_name 
    FROM pengajuan_pkl p 
    LEFT JOIN users u ON p.reviewed_by = u.id 
    WHERE p.siswa_id = ? 
    ORDER BY p.created_at DESC
");
$requests->execute([$siswaId]);
$requests = $requests->fetchAll();

// Check if student already has active placement
$hasPlacement = $db->prepare("SELECT penempatan_id FROM siswa WHERE id = ? AND penempatan_id IS NOT NULL");
$hasPlacement->execute([$siswaId]);
$hasPlacement = $hasPlacement->fetch();
// Fetch cache existing placements for autocomplete
$cachedPlacements = $db->query("SELECT * FROM penempatan WHERE is_active = 1 ORDER BY nama_perusahaan ASC")->fetchAll(PDO::FETCH_ASSOC);

include __DIR__ . '/../includes/header.php';
include __DIR__ . '/../includes/sidebar.php';

// Mark pengajuan notifications as read (AFTER sidebar renders badge count)
markNotifikasiRead($_SESSION['user_id'], 'pengajuan');
?>

<?php
$hasPendingRequest = false;
foreach ($requests as $r) {
    if (in_array($r['status'], ['pending', 'revisi'])) {
        $hasPendingRequest = true;
        break;
    }
}
?>

<main class="main-content">
    <?php include __DIR__ . '/../includes/topbar.php'; ?>

    <?php if ($hasPlacement && !$hasPendingRequest): ?>
        <div class="alert alert-info mb-3">
            <span><i class="fas fa-info-circle"></i> Anda terdaftar di tempat PKL aktif. Jika Anda <strong>mutasi / pindah tempat</strong>, silakan buat pengajuan baru.</span>
        </div>
    <?php elseif ($hasPlacement && $hasPendingRequest): ?>
        <div class="alert alert-success mb-3">
            <span><i class="fas fa-check-circle"></i> Anda memiliki penempatan aktif. Pengajuan mutasi/pindah lokasi Anda sedang diproses.</span>
        </div>
    <?php endif; ?>

    <div class="card mb-3">
        <div class="card-header">
            <h3 class="card-title">
                <i class="fas fa-file-signature" style="margin-right:8px;color:#94a3b8;"></i>Pengajuan Penempatan PKL
            </h3>
            <?php if (!$hasPendingRequest && !$hasPlacement): ?>
                <button class="btn btn-primary btn-sm" onclick="openAddModal()">
                    <i class="fas fa-plus"></i> Ajukan Baru
                </button>
            <?php elseif ($hasPlacement && empty($requests) && !$hasPendingRequest): ?>
                <button class="btn btn-primary btn-sm" onclick="openAddModal()">
                    <i class="fas fa-exchange-alt"></i> Ajukan Pindah Lokasi
                </button>
            <?php endif; ?>
        </div>

        <!-- Alur Pengajuan -->
        <div style="margin-bottom:20px;padding:14px 16px;background:var(--bg-input);border-radius:var(--radius-sm);border:1px solid var(--border);">
            <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin-bottom:10px;">Alur Pengajuan</p>
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:24px;height:24px;border-radius:50%;background:var(--primary);color:white;font-size:.72rem;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">1</span>
                    <span style="font-size:.85rem;color:var(--text);">Isi data &amp; upload berkas</span>
                </div>
                <span style="color:var(--border-light);padding:0 4px;">→</span>
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:24px;height:24px;border-radius:50%;background:var(--warning);color:#1a1a1a;font-size:.72rem;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">2</span>
                    <span style="font-size:.85rem;color:var(--text);">Pembina verifikasi</span>
                </div>
                <span style="color:var(--border-light);padding:0 4px;">→</span>
                <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:24px;height:24px;border-radius:50%;background:var(--success);color:white;font-size:.72rem;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">3</span>
                    <span style="font-size:.85rem;color:var(--text);">Disetujui → penempatan aktif</span>
                </div>
            </div>
        </div>

        <?php if (empty($requests)): ?>
            <div class="empty-state">
                <i class="fas fa-file-alt"></i>
                <h3>Belum ada pengajuan</h3>
                <p>Ajukan tempat PKL dengan melengkapi data perusahaan, lokasi, dan berkas yang diperlukan.</p>
            </div>
        <?php else: ?>
            <div style="display:flex;flex-direction:column;gap:10px;">
                <?php foreach ($requests as $r):
                    $statusColor = match($r['status']) {
                        'disetujui' => 'var(--success)',
                        'ditolak'   => 'var(--danger)',
                        'revisi'    => 'var(--warning)',
                        'mutasi'    => 'var(--text-muted)',
                        default     => 'var(--primary)',
                    };
                    $bc = match($r['status']) {
                        'disetujui' => 'badge-success',
                        'ditolak'   => 'badge-danger',
                        'revisi'    => 'badge-warning',
                        'mutasi'    => 'badge-secondary',
                        default     => 'badge-info'
                    };
                ?>
                    <div class="animate-item" style="border:1px solid var(--border);border-left:4px solid <?= $statusColor ?>;border-radius:var(--radius-sm);padding:14px 18px; <?= $r['status'] === 'mutasi' ? 'opacity:0.65;' : '' ?>">
                        <!-- Header: nama + badge + tombol -->
                        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
                            <div>
                                <?php 
                                    $namaLower = strtolower($r['nama_perusahaan']);
                                    $logoFile = null;
                                    if (str_contains($namaLower, 'pindad')) $logoFile = 'pindad.png';
                                    elseif (str_contains($namaLower, 'chang shin')) $logoFile = 'chang_shin.png';
                                    elseif (str_contains($namaLower, 'mattel')) $logoFile = 'mattel.png';
                                    elseif (str_contains($namaLower, 'mayora')) $logoFile = 'mayora.png';
                                ?>
                                <div style="font-size:.95rem;font-weight:700;color:var(--text-heading);margin-bottom:3px;display:flex;align-items:center;gap:6px;">
                                    <?php if ($logoFile): ?>
                                        <img src="<?= BASE_URL ?>/assets/img/logoperusahaan/<?= $logoFile ?>" alt="Logo" style="width:16px;height:16px;object-fit:contain;">
                                    <?php else: ?>
                                        <i class="fas fa-building" style="color:var(--text-muted);"></i>
                                    <?php endif; ?>
                                    <?= htmlspecialchars($r['nama_perusahaan']) ?>
                                </div>
                                <div style="font-size:.82rem;color:var(--text-secondary);">
                                    <i class="fas fa-map-marker-alt" style="margin-right:4px;"></i><?= htmlspecialchars($r['alamat_perusahaan']) ?>
                                </div>
                            </div>
                            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap;">
                                <span class="badge <?= $bc ?>"><?= ucfirst($r['status']) ?></span>
                                <?php if (in_array($r['status'], ['pending', 'revisi'])): ?>
                                    <button class="btn btn-outline btn-sm" title="Edit" onclick='editPengajuan(<?= json_encode($r) ?>)'>
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <form method="POST" style="display:inline;" onsubmit="return confirmAction('Hapus pengajuan ini?')">
                                        <input type="hidden" name="action" value="delete">
                                        <input type="hidden" name="pengajuan_id" value="<?= $r['id'] ?>">
                                        <button type="submit" class="btn btn-danger btn-sm"><i class="fas fa-trash"></i></button>
                                    </form>
                                <?php endif; ?>
                                <?php if ($r['status'] === 'disetujui' && $hasPlacement && !$hasPendingRequest): ?>
                                    <button class="btn btn-primary btn-sm" onclick="openAddModal()">
                                        <i class="fas fa-exchange-alt"></i> Pindah Lokasi
                                    </button>
                                <?php endif; ?>
                            </div>
                        </div>

                        <!-- Detail baris -->
                        <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:.8rem;color:var(--text-secondary);margin-bottom:8px;">
                            <?php if ($r['bidang_usaha']): ?>
                                <span><i class="fas fa-briefcase" style="margin-right:4px;"></i><?= htmlspecialchars($r['bidang_usaha']) ?></span>
                            <?php endif; ?>
                            <span><i class="fas fa-calendar" style="margin-right:4px;"></i><?= formatTanggal($r['tanggal_mulai']) ?> — <?= formatTanggal($r['tanggal_selesai']) ?></span>
                            <?php if ($r['latitude'] && $r['longitude']): ?>
                                <span style="color:var(--primary);"><i class="fas fa-crosshairs" style="margin-right:4px;"></i>Lokasi tercatat</span>
                            <?php endif; ?>
                            <span style="color:var(--text-muted);"><i class="fas fa-clock" style="margin-right:4px;"></i>Diajukan: <?= formatTanggal($r['created_at']) ?></span>
                        </div>

                        <!-- Berkas -->
                        <?php if ($r['surat_permohonan'] || $r['surat_balasan'] || $r['dokumen_pendukung']): ?>
                            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
                                <?php if ($r['surat_permohonan']): ?>
                                    <a href="<?= BASE_URL ?>/assets/uploads/<?= $r['surat_permohonan'] ?>" target="_blank" class="badge badge-primary" style="text-decoration:none;">
                                        <i class="fas fa-file-pdf"></i> Surat Permohonan
                                    </a>
                                <?php endif; ?>
                                <?php if ($r['surat_balasan']): ?>
                                    <a href="<?= BASE_URL ?>/assets/uploads/<?= $r['surat_balasan'] ?>" target="_blank" class="badge badge-primary" style="text-decoration:none;">
                                        <i class="fas fa-file-pdf"></i> Surat Balasan
                                    </a>
                                <?php endif; ?>
                                <?php if ($r['dokumen_pendukung']): ?>
                                    <a href="<?= BASE_URL ?>/assets/uploads/<?= $r['dokumen_pendukung'] ?>" target="_blank" class="badge badge-primary" style="text-decoration:none;">
                                        <i class="fas fa-paperclip"></i> Dokumen Pendukung
                                    </a>
                                <?php endif; ?>
                            </div>
                        <?php endif; ?>

                        <!-- Reviewer -->
                        <?php if ($r['reviewer_name'] && $r['status'] !== 'pending'): ?>
                            <div style="font-size:.8rem;color:var(--text-secondary);">
                                <i class="fas fa-user-check" style="margin-right:4px;color:<?= $statusColor ?>;"></i>
                                <?= match($r['status']) { 'disetujui' => 'Disetujui', 'mutasi' => 'Disetujui (Mutasi)', 'ditolak' => 'Ditolak', default => 'Direview' } ?>
                                oleh <strong><?= htmlspecialchars($r['reviewer_name']) ?></strong>
                                <?php if ($r['reviewed_at']): ?>
                                    <span style="color:var(--text-muted);"> · <?= formatTanggal($r['reviewed_at']) ?></span>
                                <?php endif; ?>
                            </div>
                        <?php endif; ?>

                        <!-- Catatan admin -->
                        <?php if ($r['catatan_admin']): ?>
                            <div style="margin-top:8px;padding:10px 12px;background:var(--bg-input);border-radius:var(--radius-sm);border-left:3px solid <?= $r['status'] === 'ditolak' ? 'var(--danger)' : 'var(--warning)' ?>;font-size:.82rem;">
                                <strong style="color:<?= $r['status'] === 'ditolak' ? 'var(--danger)' : 'var(--warning)' ?>;">Catatan Pembina:</strong><br>
                                <?= nl2br(htmlspecialchars($r['catatan_admin'])) ?>
                            </div>
                        <?php endif; ?>
                    </div>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
</main>

<!-- Add Pengajuan Modal -->
<div class="modal-overlay" id="addPengajuanModal">
    <div class="modal" style="max-width:700px;">
        <div class="modal-header">
            <h3 class="modal-title"><i class="fas fa-file-signature" style="margin-right:8px;color:#94a3b8;"></i>Ajukan Penempatan PKL</h3>
            <button class="modal-close" onclick="closeModal('addPengajuanModal')">&times;</button>
        </div>
        <form method="POST" action="" enctype="multipart/form-data">
            <input type="hidden" name="action" value="submit">
            <input type="hidden" name="latitude" id="addLat" value="">
            <input type="hidden" name="longitude" id="addLng" value="">
            <div class="modal-body" style="max-height:70vh;overflow-y:auto;">

                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-building" style="margin-right:6px;"></i>Data Perusahaan / Instansi
                </p>
                <div class="form-group" style="position:relative;">
                    <label class="form-label">Nama Perusahaan/Instansi *</label>
                    <input type="text" name="nama_perusahaan" id="addNamaPerusahaan" class="form-control"
                        placeholder="Ketik nama perusahaan..." autocomplete="off"
                        onkeyup="searchCompany(this.value)" onfocus="searchCompany(this.value)" required>
                    <div id="autocompleteResults"
                        style="display:none;position:absolute;z-index:1000;background:var(--bg-card);width:100%;border:1px solid var(--border);border-radius:var(--radius-sm);max-height:220px;overflow-y:auto;margin-top:2px;">
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Alamat Lengkap *</label>
                    <textarea name="alamat_perusahaan" id="addAlamat" class="form-control" rows="2" placeholder="Alamat lengkap perusahaan" required></textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Bidang Usaha</label>
                        <input type="text" name="bidang_usaha" class="form-control" placeholder="Contoh: Teknologi Informasi">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Nama Pimpinan</label>
                        <input type="text" name="nama_pimpinan" class="form-control" placeholder="Direktur/pimpinan">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">No. Telepon Perusahaan</label>
                        <input type="text" name="no_telp_perusahaan" id="addTelp" class="form-control" placeholder="021-xxxxxxx">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Email Perusahaan</label>
                        <input type="email" name="email_perusahaan" class="form-control" placeholder="hrd@perusahaan.com">
                    </div>
                </div>

                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin:20px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-map-marker-alt" style="margin-right:6px;"></i>Lokasi PKL (untuk presensi)
                </p>
                <p style="font-size:.82rem;color:var(--text-muted);margin-bottom:10px;">
                    <i class="fas fa-info-circle" style="margin-right:4px;color:var(--info);"></i>
                    Klik peta untuk menentukan lokasi. Titik ini menjadi pusat radius absensi 50m.
                </p>
                <div id="addMap" style="height:250px;border-radius:var(--radius-sm);overflow:hidden;border:1px solid var(--border);margin-bottom:8px;"></div>
                <div id="addMapInfo" style="font-size:.8rem;color:var(--text-muted);margin-bottom:12px;">
                    <i class="fas fa-crosshairs" style="margin-right:4px;"></i> Belum dipilih — klik peta untuk set lokasi
                </div>

                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin:20px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-calendar-alt" style="margin-right:6px;"></i>Periode PKL
                </p>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Tanggal Mulai *</label>
                        <input type="date" name="tanggal_mulai" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Tanggal Selesai *</label>
                        <input type="date" name="tanggal_selesai" class="form-control" required>
                    </div>
                </div>

                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin:20px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-paperclip" style="margin-right:6px;"></i>Upload Berkas
                </p>
                <div class="form-group">
                    <label class="form-label">Surat Permohonan PKL</label>
                    <input type="file" name="surat_permohonan" class="form-control" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx">
                    <small style="color:var(--text-muted);font-size:.75rem;">PDF, JPG, PNG, DOC (max 5MB)</small>
                </div>
                <div class="form-group">
                    <label class="form-label">Surat Balasan Perusahaan</label>
                    <input type="file" name="surat_balasan" class="form-control" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx">
                    <small style="color:var(--text-muted);font-size:.75rem;">Upload jika sudah ada surat balasan</small>
                </div>
                <div class="form-group">
                    <label class="form-label">Dokumen Pendukung Lainnya</label>
                    <input type="file" name="dokumen_pendukung" class="form-control" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx">
                    <small style="color:var(--text-muted);font-size:.75rem;">Profil perusahaan, MoU, dll (opsional)</small>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline" onclick="closeModal('addPengajuanModal')">Batal</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-paper-plane"></i> Kirim Pengajuan</button>
            </div>
        </form>
    </div>
</div>

<!-- Edit Pengajuan Modal -->
<div class="modal-overlay" id="editPengajuanModal">
    <div class="modal" style="max-width:700px;">
        <div class="modal-header">
            <h3 class="modal-title"><i class="fas fa-edit" style="margin-right:8px;color:#94a3b8;"></i>Edit Pengajuan</h3>
            <button class="modal-close" onclick="closeModal('editPengajuanModal')">&times;</button>
        </div>
        <form method="POST" action="" enctype="multipart/form-data">
            <input type="hidden" name="action" value="edit">
            <input type="hidden" name="pengajuan_id" id="editId">
            <input type="hidden" name="latitude" id="editLat">
            <input type="hidden" name="longitude" id="editLng">
            <input type="hidden" name="existing_surat_permohonan" id="editExSuratPermohonan">
            <input type="hidden" name="existing_surat_balasan" id="editExSuratBalasan">
            <input type="hidden" name="existing_dokumen_pendukung" id="editExDokPendukung">
            <div class="modal-body" style="max-height:70vh;overflow-y:auto;">
                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-building" style="margin-right:6px;"></i>Data Perusahaan / Instansi
                </p>
                <div class="form-group">
                    <label class="form-label">Nama Perusahaan/Instansi *</label>
                    <input type="text" name="nama_perusahaan" id="editNamaPerusahaan" class="form-control" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Alamat Lengkap *</label>
                    <textarea name="alamat_perusahaan" id="editAlamat" class="form-control" rows="2" required></textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Bidang Usaha</label>
                        <input type="text" name="bidang_usaha" id="editBidang" class="form-control">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Nama Pimpinan</label>
                        <input type="text" name="nama_pimpinan" id="editPimpinan" class="form-control">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">No. Telepon</label>
                        <input type="text" name="no_telp_perusahaan" id="editTelp" class="form-control">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <input type="email" name="email_perusahaan" id="editEmail" class="form-control">
                    </div>
                </div>

                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin:20px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-map-marker-alt" style="margin-right:6px;"></i>Lokasi PKL
                </p>
                <div id="editMap" style="height:250px;border-radius:var(--radius-sm);overflow:hidden;border:1px solid var(--border);margin-bottom:8px;"></div>
                <div id="editMapInfo" style="font-size:.8rem;color:var(--text-muted);margin-bottom:12px;">
                    <i class="fas fa-crosshairs" style="margin-right:4px;"></i> Klik peta untuk mengubah lokasi
                </div>

                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin:20px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-calendar-alt" style="margin-right:6px;"></i>Periode PKL
                </p>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Tanggal Mulai *</label>
                        <input type="date" name="tanggal_mulai" id="editMulai" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Tanggal Selesai *</label>
                        <input type="date" name="tanggal_selesai" id="editSelesai" class="form-control" required>
                    </div>
                </div>

                <p style="font-size:.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:.05em;margin:20px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--border);">
                    <i class="fas fa-paperclip" style="margin-right:6px;"></i>Ganti Berkas (opsional)
                </p>
                <div id="editFileInfo" style="margin-bottom:12px;"></div>
                <div class="form-group">
                    <label class="form-label">Surat Permohonan PKL</label>
                    <input type="file" name="surat_permohonan" class="form-control" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx">
                </div>
                <div class="form-group">
                    <label class="form-label">Surat Balasan Perusahaan</label>
                    <input type="file" name="surat_balasan" class="form-control" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx">
                </div>
                <div class="form-group">
                    <label class="form-label">Dokumen Pendukung</label>
                    <input type="file" name="dokumen_pendukung" class="form-control" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx">
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline" onclick="closeModal('editPengajuanModal')">Batal</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Update Pengajuan</button>
            </div>
        </form>
    </div>
</div>

<script>
    let addMap, addMarker, addCircle;
    let editMap, editMarker, editCircle;

    function openAddModal() {
        openModal('addPengajuanModal');
        setTimeout(() => {
            if (addMap) { addMap.remove(); addMap = null; }

            addMap = L.map('addMap').setView([-6.2, 106.8], 10);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap'
            }).addTo(addMap);

            addMap.on('click', function (e) {
                const lat = e.latlng.lat.toFixed(8);
                const lng = e.latlng.lng.toFixed(8);

                document.getElementById('addLat').value = lat;
                document.getElementById('addLng').value = lng;

                if (addMarker) { addMap.removeLayer(addMarker); }
                if (addCircle) { addMap.removeLayer(addCircle); }

                addMarker = L.marker(e.latlng, { draggable: true }).addTo(addMap);
                addCircle = L.circle(e.latlng, {
                    radius: 50, color: '#1c398e', fillColor: '#1c398e', fillOpacity: 0.12, weight: 2, dashArray: '5, 10'
                }).addTo(addMap);

                addMarker.on('dragend', function (ev) {
                    const pos = ev.target.getLatLng();
                    document.getElementById('addLat').value = pos.lat.toFixed(8);
                    document.getElementById('addLng').value = pos.lng.toFixed(8);
                    addCircle.setLatLng(pos);
                    document.getElementById('addMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + pos.lat.toFixed(6) + ', ' + pos.lng.toFixed(6) + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
                });

                document.getElementById('addMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + lat + ', ' + lng + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
            });
        }, 300);
    }

    function editPengajuan(r) {
        document.getElementById('editId').value = r.id;
        document.getElementById('editNamaPerusahaan').value = r.nama_perusahaan;
        document.getElementById('editAlamat').value = r.alamat_perusahaan;
        document.getElementById('editBidang').value = r.bidang_usaha || '';
        document.getElementById('editPimpinan').value = r.nama_pimpinan || '';
        document.getElementById('editTelp').value = r.no_telp_perusahaan || '';
        document.getElementById('editEmail').value = r.email_perusahaan || '';
        document.getElementById('editLat').value = r.latitude || '';
        document.getElementById('editLng').value = r.longitude || '';
        document.getElementById('editMulai').value = r.tanggal_mulai;
        document.getElementById('editSelesai').value = r.tanggal_selesai;
        document.getElementById('editExSuratPermohonan').value = r.surat_permohonan || '';
        document.getElementById('editExSuratBalasan').value = r.surat_balasan || '';
        document.getElementById('editExDokPendukung').value = r.dokumen_pendukung || '';

        let fileHtml = '';
        if (r.surat_permohonan) fileHtml += '<span class="badge badge-primary" style="margin:2px;"><i class="fas fa-file"></i> Surat Permohonan ✓</span>';
        if (r.surat_balasan) fileHtml += '<span class="badge badge-primary" style="margin:2px;"><i class="fas fa-file"></i> Surat Balasan ✓</span>';
        if (r.dokumen_pendukung) fileHtml += '<span class="badge badge-primary" style="margin:2px;"><i class="fas fa-file"></i> Dokumen Pendukung ✓</span>';
        document.getElementById('editFileInfo').innerHTML = fileHtml || '<span style="font-size:.82rem;color:var(--text-muted);">Belum ada berkas yang diupload</span>';

        openModal('editPengajuanModal');

        setTimeout(() => {
            if (editMap) { editMap.remove(); editMap = null; }

            const lat = parseFloat(r.latitude) || -6.2;
            const lng = parseFloat(r.longitude) || 106.8;
            const hasLoc = r.latitude && r.longitude;

            editMap = L.map('editMap').setView([lat, lng], hasLoc ? 15 : 10);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap'
            }).addTo(editMap);

            if (hasLoc) {
                editMarker = L.marker([lat, lng], { draggable: true }).addTo(editMap);
                editCircle = L.circle([lat, lng], {
                    radius: 50, color: '#1c398e', fillColor: '#1c398e', fillOpacity: 0.12, weight: 2, dashArray: '5, 10'
                }).addTo(editMap);

                editMarker.on('dragend', function (ev) {
                    const pos = ev.target.getLatLng();
                    document.getElementById('editLat').value = pos.lat.toFixed(8);
                    document.getElementById('editLng').value = pos.lng.toFixed(8);
                    editCircle.setLatLng(pos);
                    document.getElementById('editMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + pos.lat.toFixed(6) + ', ' + pos.lng.toFixed(6) + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
                });

                document.getElementById('editMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + lat.toFixed(6) + ', ' + lng.toFixed(6) + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
            }

            editMap.on('click', function (e) {
                document.getElementById('editLat').value = e.latlng.lat.toFixed(8);
                document.getElementById('editLng').value = e.latlng.lng.toFixed(8);

                if (editMarker) { editMap.removeLayer(editMarker); }
                if (editCircle) { editMap.removeLayer(editCircle); }

                editMarker = L.marker(e.latlng, { draggable: true }).addTo(editMap);
                editCircle = L.circle(e.latlng, {
                    radius: 50, color: '#1c398e', fillColor: '#1c398e', fillOpacity: 0.12, weight: 2, dashArray: '5, 10'
                }).addTo(editMap);

                editMarker.on('dragend', function (ev) {
                    const pos = ev.target.getLatLng();
                    document.getElementById('editLat').value = pos.lat.toFixed(8);
                    document.getElementById('editLng').value = pos.lng.toFixed(8);
                    editCircle.setLatLng(pos);
                    document.getElementById('editMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + pos.lat.toFixed(6) + ', ' + pos.lng.toFixed(6) + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
                });

                document.getElementById('editMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + e.latlng.lat.toFixed(6) + ', ' + e.latlng.lng.toFixed(6) + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
            });
        }, 300);
    }

    const companyCache = <?= json_encode($cachedPlacements) ?>;

    function applyCompanyCache(index) {
        if (index === '') {
            document.getElementById('addNamaPerusahaan').value = '';
            document.getElementById('addAlamat').value = '';
            const t = document.getElementById('addTelp');
            if (t) t.value = '';
            return;
        }

        const c = companyCache[index];
        document.getElementById('addNamaPerusahaan').value = c.nama_perusahaan;
        document.getElementById('addAlamat').value = c.alamat;
        const t = document.getElementById('addTelp');
        if (t && c.kontak_perusahaan) {
            t.value = c.kontak_perusahaan;
        }

        if (c.latitude && c.longitude) {
            const lat = parseFloat(c.latitude);
            const lng = parseFloat(c.longitude);
            document.getElementById('addLat').value = lat.toFixed(8);
            document.getElementById('addLng').value = lng.toFixed(8);

            const pos = [lat, lng];
            if (addMap) {
                addMap.setView(pos, 15);
                if (addMarker) addMap.removeLayer(addMarker);
                if (addCircle) addMap.removeLayer(addCircle);

                addMarker = L.marker(pos, { draggable: true }).addTo(addMap);
                addCircle = L.circle(pos, { radius: 50, color: '#1c398e', fillColor: '#1c398e', fillOpacity: 0.12, weight: 2, dashArray: '5, 10' }).addTo(addMap);

                addMarker.on('dragend', function (ev) {
                    const newPos = ev.target.getLatLng();
                    document.getElementById('addLat').value = newPos.lat.toFixed(8);
                    document.getElementById('addLng').value = newPos.lng.toFixed(8);
                    addCircle.setLatLng(newPos);
                    document.getElementById('addMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + newPos.lat.toFixed(6) + ', ' + newPos.lng.toFixed(6) + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
                });

                document.getElementById('addMapInfo').innerHTML = '<i class="fas fa-check-circle" style="margin-right:4px;color:var(--success-light);"></i> Lokasi: ' + lat.toFixed(6) + ', ' + lng.toFixed(6) + ' <span class="badge badge-primary" style="margin-left:6px;">Radius 50m</span>';
            }
        }
    }

    function searchCompany(query) {
        const resultsDiv = document.getElementById('autocompleteResults');
        if (!query || query.length < 2) {
            resultsDiv.style.display = 'none';
            return;
        }

        query = query.toLowerCase();
        let matches = [];
        for (let i = 0; i < companyCache.length; i++) {
            if (companyCache[i].nama_perusahaan.toLowerCase().includes(query)) {
                matches.push({ index: i, data: companyCache[i] });
            }
        }

        if (matches.length > 0) {
            let html = '';
            matches.forEach(m => {
                const namaLower = m.data.nama_perusahaan.toLowerCase();
                let logoFile = null;
                if (namaLower.includes('pindad')) logoFile = 'pindad.png';
                else if (namaLower.includes('chang shin')) logoFile = 'chang_shin.png';
                else if (namaLower.includes('mattel')) logoFile = 'mattel.png';
                else if (namaLower.includes('mayora')) logoFile = 'mayora.png';

                const iconHtml = logoFile 
                    ? `<img src="<?= BASE_URL ?>/assets/img/logoperusahaan/${logoFile}" style="width:24px;height:24px;object-fit:contain;background:white;border-radius:4px;padding:2px;flex-shrink:0;">` 
                    : `<i class="fas fa-building" style="font-size:1.1rem;width:24px;text-align:center;flex-shrink:0;opacity:0.8;"></i>`;

                html += `<div style="padding:10px 12px; border-bottom:1px solid var(--border); cursor:pointer; transition:all 0.2s; display:flex; align-items:center; gap:12px;" 
                              onmouseover="this.style.background='var(--primary)'; this.style.color='white';" 
                              onmouseout="this.style.background='transparent'; this.style.color='';"
                              onclick="selectCompany(${m.index})">
                            ${iconHtml}
                            <div style="flex:1;min-width:0;">
                                <div style="font-weight:600; font-size:.9rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${m.data.nama_perusahaan}</div>
                                <div style="font-size:.73rem; opacity:0.8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${m.data.alamat}</div>
                            </div>
                         </div>`;
            });
            resultsDiv.innerHTML = html;
            resultsDiv.style.display = 'block';
        } else {
            resultsDiv.innerHTML = `<div style="padding:14px; text-align:center; color:var(--text-secondary); font-size:0.85rem;">
                <i class="fas fa-info-circle" style="margin-bottom:6px; font-size:1.2rem; color:var(--info);"></i><br>
                Tidak ditemukan di database.<br><strong>Silakan lanjutkan pengetikan secara manual</strong>.
            </div>`;
            resultsDiv.style.display = 'block';
        }
    }

    function selectCompany(index) {
        const resultsDiv = document.getElementById('autocompleteResults');
        resultsDiv.style.display = 'none';
        applyCompanyCache(index);
    }

    // Close autocomplete when clicking outside
    document.addEventListener('click', function (e) {
        if (e.target.id !== 'addNamaPerusahaan') {
            const resultsDiv = document.getElementById('autocompleteResults');
            if (resultsDiv) resultsDiv.style.display = 'none';
        }
    });
</script>

<?php include __DIR__ . '/../includes/footer.php'; ?>
