<?php
/**
 * Admin — Manage Students
 */
require_once __DIR__ . '/../config/auth.php';
requireRole('admin', 'pembimbing');

$db = getDB();
$pageTitle = 'Data Siswa';

// Handle actions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    if ($action === 'delete' && isset($_POST['id'])) {
        $stmt = $db->prepare("SELECT user_id FROM siswa WHERE id = ?");
        $stmt->execute([$_POST['id']]);
        $siswa = $stmt->fetch();
        if ($siswa) {
            $db->prepare("DELETE FROM users WHERE id = ?")->execute([$siswa['user_id']]);
            setFlash('success', 'Data siswa berhasil dihapus.');
        }
        redirect('/admin/siswa.php');
    }

    if ($action === 'assign') {
        $stmt = $db->prepare("UPDATE siswa SET penempatan_id = ?, pembimbing_id = ? WHERE id = ?");
        $stmt->execute([
            $_POST['penempatan_id'] ?: null,
            $_POST['pembimbing_id'] ?: null,
            $_POST['siswa_id']
        ]);
        setFlash('success', 'Penempatan siswa berhasil diperbarui.');
        redirect('/admin/siswa.php');
    }

    if ($action === 'add') {
        $namaLengkap = trim($_POST['nama_lengkap']);
        $username = strtolower(preg_replace('/\s+/', '_', $namaLengkap));
        $username = preg_replace('/[^a-z0-9_]/', '', $username);
        $result = registerUser([
            'username' => $username,
            'password' => $_POST['password'],
            'nama_lengkap' => $namaLengkap,
            'email' => $_POST['email'] ?? '',
            'nisn' => $_POST['nisn'],
            'kelas' => $_POST['kelas'],
            'jurusan' => 'Elektronika Industri',
            'no_hp' => $_POST['no_hp'] ?? '',
        ]);
        setFlash($result['success'] ? 'success' : 'danger', $result['message']);
        redirect('/admin/siswa.php');
    }

    if ($action === 'reset_password') {
        $stmt = $db->prepare("SELECT s.user_id, s.nisn, u.nama_lengkap FROM siswa s JOIN users u ON s.user_id = u.id WHERE s.id = ?");
        $stmt->execute([$_POST['id']]);
        $data = $stmt->fetch();

        if ($data) {
            $newPassword = $data['nisn'];
            $db->prepare("UPDATE users SET password = ? WHERE id = ?")->execute([
                password_hash($newPassword, PASSWORD_DEFAULT),
                $data['user_id']
            ]);
            setFlash('success', "Password <b>{$data['nama_lengkap']}</b> berhasil direset menjadi NISN (<b>{$newPassword}</b>).");
        } else {
            setFlash('danger', 'Data siswa tidak ditemukan.');
        }
        redirect('/admin/siswa.php');
    }
}

// Fetch students
$students = $db->query("
    SELECT s.*, u.nama_lengkap, u.username, u.email, u.is_active, u.foto,
           p.nama_perusahaan,
           pb.nama_lengkap AS pembimbing_nama
    FROM siswa s
    JOIN users u ON s.user_id = u.id
    LEFT JOIN penempatan p ON s.penempatan_id = p.id
    LEFT JOIN users pb ON s.pembimbing_id = pb.id
    ORDER BY s.kelas ASC, u.nama_lengkap ASC
")->fetchAll();

// Fetch placements for dropdown
$placements = $db->query("SELECT id, nama_perusahaan FROM penempatan WHERE is_active = 1 ORDER BY nama_perusahaan")->fetchAll();
$pembimbings = $db->query("SELECT id, nama_lengkap FROM users WHERE role = 'pembimbing' AND is_active = 1 ORDER BY nama_lengkap")->fetchAll();

include __DIR__ . '/../includes/header.php';
include __DIR__ . '/../includes/sidebar.php';
?>

<main class="main-content">
    <?php include __DIR__ . '/../includes/topbar.php'; ?>

    <div class="d-flex align-center justify-between mb-3" style="flex-wrap:wrap;gap:12px;">
        <div>
            <h2 style="font-size:1.2rem;font-weight:700;color:var(--text-heading);margin-bottom:4px;">
                <i class="fas fa-user-graduate" style="margin-right:8px;color:var(--primary);"></i>Daftar Siswa PKL
            </h2>
            <p style="font-size:.85rem;color:var(--text-muted);">
                Total <?= count($students) ?> siswa terdaftar
            </p>
        </div>
        <button class="btn btn-primary" onclick="openModal('addModal')">
            <i class="fas fa-plus"></i> Tambah Siswa
        </button>
    </div>

    <?php if (!empty($students)): ?>
    <!-- Filter & Search Bar -->
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:20px;">
        <!-- Search -->
        <div style="position:relative;flex:1;min-width:180px;max-width:280px;">
            <i class="fas fa-search" style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text-muted);font-size:.85rem;"></i>
            <input type="text" id="searchSiswa" placeholder="Cari nama siswa..."
                style="width:100%;padding:8px 12px 8px 36px;border:1.5px solid var(--border);border-radius:10px;background:var(--card-bg);color:var(--text);font-size:.875rem;outline:none;transition:border-color .2s;"
                oninput="filterSiswa()" onfocus="this.style.borderColor='var(--primary)'" onblur="this.style.borderColor='var(--border)'">
        </div>
        <!-- Kelas filter pills -->
        <div id="kelasPills" style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="kelas-pill active" data-kelas="all" onclick="setKelasFilter('all')">
                Semua
            </button>
            <?php
            $kelasList = array_unique(array_column($students, 'kelas'));
            sort($kelasList);
            foreach ($kelasList as $k):
            ?>
            <button class="kelas-pill" data-kelas="<?= htmlspecialchars($k) ?>" onclick="setKelasFilter('<?= htmlspecialchars($k, ENT_QUOTES) ?>')">
                <?= htmlspecialchars($k) ?>
            </button>
            <?php endforeach; ?>
        </div>
        <!-- Result count -->
        <span id="filterCount" style="font-size:.8rem;color:var(--text-muted);margin-left:auto;"></span>
    </div>
    <?php endif; ?>

    <?php if (empty($students)): ?>
        <div class="card animate-item" style="text-align:center;padding:50px 24px;">
            <i class="fas fa-users" style="font-size:2.5rem;margin-bottom:12px;color:var(--border-light);"></i>
            <h3 style="font-size:1rem;color:var(--text-muted);font-weight:500;margin-bottom:4px;">Belum ada data siswa</h3>
            <p style="font-size:.85rem;color:var(--text-muted);">Klik "Tambah Siswa" untuk menambahkan data.</p>
        </div>
    <?php else: ?>
        <?php
        // Group students by kelas
        $groupedStudents = [];
        foreach ($students as $s) {
            $kelas = $s['kelas'] ?: 'Belum ditentukan';
            $groupedStudents[$kelas][] = $s;
        }
        ?>
        <?php foreach ($groupedStudents as $kelas => $kelasStudents): ?>
            <div class="kelas-group" data-kelas="<?= htmlspecialchars($kelas) ?>" style="margin-bottom:24px;">
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
                    <div style="width:6px;height:24px;border-radius:3px;background:var(--primary);"></div>
                    <h3 style="font-size:1rem;font-weight:700;color:var(--text-heading);">
                        <?= htmlspecialchars($kelas) ?>
                    </h3>
                    <span class="badge badge-primary kelas-count" style="font-size:.72rem;">
                        <?= count($kelasStudents) ?> siswa
                    </span>
                </div>
                <!-- List container -->
                <div class="card animate-item" style="padding:0;overflow:hidden;">
                    <?php foreach ($kelasStudents as $i => $s): ?>
                        <div class="siswa-card siswa-list-row"
                             data-nama="<?= strtolower(htmlspecialchars($s['nama_lengkap'])) ?>"
                             data-kelas="<?= htmlspecialchars($s['kelas']) ?>"
                             style="display:flex;align-items:center;gap:14px;padding:12px 18px;<?= $i > 0 ? 'border-top:1px solid var(--border);' : '' ?>">

                            <!-- Avatar -->
                            <?php if (!empty($s['foto']) && file_exists(__DIR__ . '/../uploads/profil/' . $s['foto'])): ?>
                                <img src="<?= BASE_URL ?>/uploads/profil/<?= $s['foto'] ?>" alt="Foto"
                                    style="width:42px;height:42px;border-radius:50%;object-fit:cover;flex-shrink:0;border:2px solid var(--border);">
                            <?php else: ?>
                                <div style="width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--accent));display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:1rem;flex-shrink:0;">
                                    <?= strtoupper(substr($s['nama_lengkap'], 0, 1)) ?>
                                </div>
                            <?php endif; ?>

                            <!-- Nama + NISN -->
                            <div style="flex:1;min-width:0;">
                                <div style="font-weight:600;font-size:.9rem;color:var(--text-heading);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                    <?= htmlspecialchars($s['nama_lengkap']) ?>
                                </div>
                                <div style="font-size:.76rem;color:var(--text-muted);margin-top:2px;">
                                    NISN: <?= htmlspecialchars($s['nisn']) ?>
                                </div>
                            </div>

                            <!-- PKL Badge -->
                            <div style="flex-shrink:0;min-width:80px;text-align:center;">
                                <?php if ($s['nama_perusahaan']): ?>
                                    <span class="badge badge-success"
                                        style="font-size:.7rem;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block;"
                                        title="<?= htmlspecialchars($s['nama_perusahaan']) ?>">
                                        <?= htmlspecialchars($s['nama_perusahaan']) ?>
                                    </span>
                                <?php else: ?>
                                    <span class="badge badge-warning" style="font-size:.7rem;">Belum PKL</span>
                                <?php endif; ?>
                            </div>

                            <!-- Pembimbing -->
                            <div style="flex-shrink:0;min-width:100px;font-size:.78rem;color:var(--text-secondary);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px;"
                                title="<?= htmlspecialchars($s['pembimbing_nama'] ?? '') ?>">
                                <i class="fas fa-chalkboard-teacher" style="color:var(--text-muted);margin-right:4px;"></i>
                                <?= htmlspecialchars($s['pembimbing_nama'] ?? '—') ?>
                            </div>

                            <!-- Actions -->
                            <div style="display:flex;gap:6px;flex-shrink:0;">
                                <button class="btn btn-outline btn-sm" title="Assign Penempatan"
                                    onclick="openAssign(<?= $s['id'] ?>, '<?= htmlspecialchars($s['nama_lengkap'], ENT_QUOTES) ?>', <?= $s['penempatan_id'] ?? 'null' ?>, <?= $s['pembimbing_id'] ?? 'null' ?>)">
                                    <i class="fas fa-map-pin"></i>
                                </button>
                                <form method="POST" style="display:inline;"
                                    onsubmit="return confirmAction('Reset password siswa ini menjadi NISN?')">
                                    <input type="hidden" name="action" value="reset_password">
                                    <input type="hidden" name="id" value="<?= $s['id'] ?>">
                                    <button type="submit" class="btn btn-warning btn-sm" title="Reset Password ke NISN">
                                        <i class="fas fa-key"></i>
                                    </button>
                                </form>
                                <form method="POST" style="display:inline;" onsubmit="return confirmAction('Hapus siswa ini?')">
                                    <input type="hidden" name="action" value="delete">
                                    <input type="hidden" name="id" value="<?= $s['id'] ?>">
                                    <button type="submit" class="btn btn-danger btn-sm" title="Hapus">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </form>
                            </div>
                        </div>
                    <?php endforeach; ?>
                </div>
            </div>
        <?php endforeach; ?>
    <?php endif; ?>
</main>

<!-- Add Student Modal -->
<div class="modal-overlay" id="addModal">
    <div class="modal">
        <div class="modal-header">
            <h3 class="modal-title">Tambah Siswa Baru</h3>
            <button class="modal-close" onclick="closeModal('addModal')">&times;</button>
        </div>
        <form method="POST" action="">
            <input type="hidden" name="action" value="add">
            <div class="modal-body">
                <div class="form-group">
                    <label class="form-label">Nama Lengkap *</label>
                    <input type="text" name="nama_lengkap" class="form-control" placeholder="Nama lengkap siswa"
                        required>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">NISN * <span
                                style="font-weight:400;color:var(--text-muted);font-size:.75rem;">(digunakan sebagai
                                login)</span></label>
                        <input type="text" name="nisn" class="form-control" required maxlength="10" oninput="this.value = this.value.replace(/[^0-9]/g, '').slice(0, 10);">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Kelas *</label>
                        <select name="kelas" class="form-control" required>
                            <option value="">-- Pilih Kelas --</option>
                            <option value="XII ELIN 1">XII ELIN 1</option>
                            <option value="XII ELIN 2">XII ELIN 2</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Jurusan</label>
                    <input type="text" class="form-control" value="Elektronika Industri" disabled style="opacity:.7;">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <input type="email" name="email" class="form-control">
                    </div>
                    <div class="form-group">
                        <label class="form-label">No. HP</label>
                        <input type="text" name="no_hp" class="form-control">
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Password *</label>
                    <input type="password" name="password" class="form-control" required minlength="6"
                        placeholder="Min. 6 karakter">
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline" onclick="closeModal('addModal')">Batal</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Simpan</button>
            </div>
        </form>
    </div>
</div>

<!-- Assign Placement Modal -->
<div class="modal-overlay" id="assignModal">
    <div class="modal">
        <div class="modal-header">
            <h3 class="modal-title">Assign Penempatan</h3>
            <button class="modal-close" onclick="closeModal('assignModal')">&times;</button>
        </div>
        <form method="POST" action="">
            <input type="hidden" name="action" value="assign">
            <input type="hidden" name="siswa_id" id="assignSiswaId">
            <div class="modal-body">
                <p class="mb-2" style="color:var(--text-secondary);">Siswa: <strong id="assignSiswaName"></strong></p>
                <div class="form-group">
                    <label class="form-label">Tempat PKL</label>
                    <select name="penempatan_id" id="assignPenempatan" class="form-control">
                        <option value="">-- Pilih Penempatan --</option>
                        <?php foreach ($placements as $p): ?>
                            <option value="<?= $p['id'] ?>">
                                <?= htmlspecialchars($p['nama_perusahaan']) ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Guru Pengarah</label>
                    <select name="pembimbing_id" id="assignPembimbing" class="form-control">
                        <option value="">-- Pilih Guru --</option>
                        <?php foreach ($pembimbings as $pb): ?>
                            <option value="<?= $pb['id'] ?>">
                                <?= htmlspecialchars($pb['nama_lengkap']) ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline" onclick="closeModal('assignModal')">Batal</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-check"></i> Simpan</button>
            </div>
        </form>
    </div>
</div>

<style>
    .kelas-pill {
        padding: 6px 14px;
        border-radius: 20px;
        border: 1.5px solid var(--border);
        background: var(--card-bg);
        color: var(--text-secondary);
        font-size: .8rem;
        font-weight: 600;
        cursor: pointer;
        transition: all .18s ease;
    }
    .kelas-pill:hover {
        border-color: var(--primary);
        color: var(--primary);
    }
    .kelas-pill.active {
        background: var(--primary);
        border-color: var(--primary);
        color: #fff;
    }
    .siswa-card {
        transition: opacity .2s ease, transform .2s ease;
    }
    .siswa-card.hidden {
        display: none !important;
    }
    .siswa-list-row {
        transition: background .15s ease;
    }
    .siswa-list-row:hover {
        background: var(--hover-bg, rgba(28,57,142,0.04));
    }
</style>

<script>
    function openAssign(id, name, penempatanId, pembimbingId) {
        document.getElementById('assignSiswaId').value = id;
        document.getElementById('assignSiswaName').textContent = name;
        document.getElementById('assignPenempatan').value = penempatanId || '';
        document.getElementById('assignPembimbing').value = pembimbingId || '';
        openModal('assignModal');
    }

    let activeKelas = 'all';

    function setKelasFilter(kelas) {
        activeKelas = kelas;
        // Update pill active state
        document.querySelectorAll('.kelas-pill').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.kelas === kelas);
        });
        filterSiswa();
    }

    function filterSiswa() {
        const search = (document.getElementById('searchSiswa')?.value || '').toLowerCase().trim();
        let totalVisible = 0;

        document.querySelectorAll('.kelas-group').forEach(group => {
            const groupKelas = group.dataset.kelas;
            const kelasMatch = activeKelas === 'all' || groupKelas === activeKelas;
            let groupVisible = 0;

            group.querySelectorAll('.siswa-card').forEach(card => {
                const nama = card.dataset.nama || '';
                const cardKelas = card.dataset.kelas || '';
                const kelasCardMatch = activeKelas === 'all' || cardKelas === activeKelas;
                const namaMatch = !search || nama.includes(search);

                if (kelasCardMatch && namaMatch) {
                    card.classList.remove('hidden');
                    groupVisible++;
                    totalVisible++;
                } else {
                    card.classList.add('hidden');
                }
            });

            // Show/hide group header based on visible cards
            group.style.display = groupVisible > 0 ? '' : 'none';

            // Update count badge
            const badge = group.querySelector('.kelas-count');
            if (badge) badge.textContent = groupVisible + ' siswa';
        });

        // Update result count
        const countEl = document.getElementById('filterCount');
        if (countEl) {
            if (search || activeKelas !== 'all') {
                countEl.textContent = totalVisible + ' siswa ditemukan';
            } else {
                countEl.textContent = '';
            }
        }
    }
</script>

<?php include __DIR__ . '/../includes/footer.php'; ?>