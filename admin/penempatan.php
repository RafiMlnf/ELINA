<?php
/**
 * Admin — Manage Placements / Locations
 */
require_once __DIR__ . '/../config/auth.php';
requireRole('admin', 'pembimbing');

$db = getDB();
$pageTitle = 'Penempatan PKL';

// Handle actions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    if ($action === 'add' || $action === 'edit') {
        $data = [
            trim($_POST['nama_perusahaan']),
            trim($_POST['alamat']),
            (float) $_POST['latitude'],
            (float) $_POST['longitude'],
            (int) $_POST['radius_meter'],
            trim($_POST['kontak_perusahaan'] ?? ''),
            $_POST['tanggal_mulai'],
            $_POST['tanggal_selesai'],
        ];

        if ($action === 'add') {
            $stmt = $db->prepare("INSERT INTO penempatan (nama_perusahaan, alamat, latitude, longitude, radius_meter, kontak_perusahaan, tanggal_mulai, tanggal_selesai) VALUES (?,?,?,?,?,?,?,?)");
            $stmt->execute($data);
            setFlash('success', 'Penempatan berhasil ditambahkan.');
        } else {
            $data[] = (int) $_POST['id'];
            $stmt = $db->prepare("UPDATE penempatan SET nama_perusahaan=?, alamat=?, latitude=?, longitude=?, radius_meter=?, kontak_perusahaan=?, tanggal_mulai=?, tanggal_selesai=? WHERE id=?");
            $stmt->execute($data);
            setFlash('success', 'Penempatan berhasil diperbarui.');
        }
        redirect('/admin/penempatan.php');
    }

    if ($action === 'delete') {
        $db->prepare("UPDATE penempatan SET is_active = 0 WHERE id = ?")->execute([$_POST['id']]);
        setFlash('success', 'Penempatan berhasil dihapus.');
        redirect('/admin/penempatan.php');
    }
}

// Fetch placements
$placements = $db->query("
    SELECT p.*,
    (SELECT COUNT(*) FROM siswa s WHERE s.penempatan_id = p.id) as jumlah_siswa
    FROM penempatan p
    WHERE p.is_active = 1
    ORDER BY p.nama_perusahaan
")->fetchAll();

include __DIR__ . '/../includes/header.php';
include __DIR__ . '/../includes/sidebar.php';
?>

<main class="main-content">
    <?php include __DIR__ . '/../includes/topbar.php'; ?>

    <style>
        .pm-summary { display:flex; gap:10px; margin-bottom:16px; flex-wrap:wrap; }
        .pm-chip { display:flex; align-items:center; gap:8px; padding:10px 16px; background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-sm); }
        .pm-chip-icon { width:32px; height:32px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:.85rem; flex-shrink:0; }
        .pm-chip-icon.blue { background:rgba(99,102,241,.1); color:#6366f1; }
        .pm-chip-icon.green { background:rgba(16,185,129,.1); color:#059669; }
        .pm-chip-val { font-size:1.15rem; font-weight:800; color:var(--text-heading); line-height:1; }
        .pm-chip-label { font-size:.65rem; color:var(--text-muted); text-transform:uppercase; letter-spacing:.04em; font-weight:600; }

        .pm-grid { display:grid; grid-template-columns:1fr 400px; gap:14px; }
        @media(max-width:1100px) { .pm-grid { grid-template-columns:1fr; } }

        .pm-table { width:100%; border-collapse:collapse; font-size:.8rem; }
        .pm-table thead th { padding:8px 10px; text-align:left; font-size:.7rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:.04em; border-bottom:2px solid var(--border); white-space:nowrap; }
        .pm-table tbody tr { border-bottom:1px solid var(--border); transition:background .15s; }
        .pm-table tbody tr:hover { background:var(--bg-input); }
        .pm-table td { padding:8px 10px; vertical-align:middle; }

        .pm-name { font-weight:700; color:var(--text-heading); font-size:.84rem; white-space:nowrap; }
        .pm-contact { font-size:.7rem; color:var(--text-muted); }
        .pm-addr { font-size:.72rem; color:var(--text-secondary); max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .pm-period { font-size:.7rem; color:var(--text-muted); white-space:nowrap; }

        .pm-map-card { background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-lg); overflow:hidden; height:100%; display:flex; flex-direction:column; }
        .pm-map-header { padding:12px 16px; border-bottom:1px solid var(--border); font-size:.82rem; font-weight:700; color:var(--text-heading); display:flex; align-items:center; gap:6px; }
        .pm-map-body { flex:1; min-height:350px; }

        @media(max-width:900px) {
            .pm-table thead { display:none; }
            .pm-table tbody tr { display:block; padding:10px 12px; margin-bottom:6px; border:1px solid var(--border); border-radius:var(--radius-sm); }
            .pm-table td { display:flex; padding:2px 0; gap:6px; align-items:center; }
            .pm-table td::before { content:attr(data-label); font-size:.65rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; min-width:65px; flex-shrink:0; }
            .pm-addr { max-width:none; white-space:normal; }
        }
    </style>

    <!-- Summary chips -->
    <div class="pm-summary animate-item">
        <div class="pm-chip">
            <div class="pm-chip-icon blue"><i class="fas fa-building"></i></div>
            <div><div class="pm-chip-val"><?= count($placements) ?></div><div class="pm-chip-label">Total Lokasi</div></div>
        </div>
        <div class="pm-chip">
            <div class="pm-chip-icon green"><i class="fas fa-user-graduate"></i></div>
            <div><div class="pm-chip-val"><?= array_sum(array_column($placements, 'jumlah_siswa')) ?></div><div class="pm-chip-label">Total Siswa</div></div>
        </div>
        <div style="margin-left:auto;">
            <button class="btn btn-primary btn-sm" onclick="openAddModal()" style="gap:6px;">
                <i class="fas fa-plus"></i> Tambah Lokasi
            </button>
        </div>
    </div>

    <!-- Grid: Table + Map -->
    <div class="pm-grid">
        <!-- Left: Table -->
        <div class="card" style="overflow:hidden;">
            <div class="card-header" style="padding:12px 16px;">
                <h3 class="card-title" style="font-size:.9rem;">
                    <i class="fas fa-list" style="margin-right:6px;color:var(--primary);"></i>Daftar Lokasi
                </h3>
            </div>

            <?php if (empty($placements)): ?>
                <div class="empty-state" style="padding:30px;">
                    <i class="fas fa-map-marked-alt"></i>
                    <h3>Belum ada data</h3>
                    <p>Tambahkan lokasi perusahaan untuk penempatan PKL siswa.</p>
                </div>
            <?php else: ?>
                <div class="table-container" style="max-height:500px; overflow-y:auto;">
                    <table class="pm-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Perusahaan</th>
                                <th>Alamat</th>
                                <th>Radius</th>
                                <th>Periode</th>
                                <th>Siswa</th>
                                <th style="text-align:center;">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($placements as $i => $p): ?>
                            <tr class="animate-item">
                                <td data-label="#"><?= $i + 1 ?></td>
                                <td data-label="Perusahaan">
                                    <div class="pm-name"><?= htmlspecialchars($p['nama_perusahaan']) ?></div>
                                    <?php if ($p['kontak_perusahaan']): ?>
                                        <div class="pm-contact"><i class="fas fa-phone" style="margin-right:3px;font-size:.6rem;"></i><?= htmlspecialchars($p['kontak_perusahaan']) ?></div>
                                    <?php endif; ?>
                                </td>
                                <td data-label="Alamat">
                                    <div class="pm-addr" title="<?= htmlspecialchars($p['alamat']) ?>"><?= htmlspecialchars($p['alamat']) ?></div>
                                </td>
                                <td data-label="Radius"><span class="badge badge-primary" style="font-size:.68rem;"><?= $p['radius_meter'] ?>m</span></td>
                                <td data-label="Periode">
                                    <div class="pm-period"><?= date('d/m/y', strtotime($p['tanggal_mulai'])) ?></div>
                                    <div class="pm-period">s/d <?= date('d/m/y', strtotime($p['tanggal_selesai'])) ?></div>
                                </td>
                                <td data-label="Siswa"><span class="badge badge-info" style="font-size:.68rem;"><?= $p['jumlah_siswa'] ?></span></td>
                                <td data-label="Aksi" style="text-align:center;">
                                    <div style="display:flex;gap:4px;justify-content:center;">
                                        <button class="btn btn-outline btn-sm" style="padding:4px 7px;font-size:.7rem;" title="Edit"
                                            onclick="openEditModal(<?= htmlspecialchars(json_encode($p)) ?>)">
                                            <i class="fas fa-edit"></i>
                                        </button>
                                        <form method="POST" style="display:inline;" onsubmit="return confirmAction('Hapus penempatan ini?')">
                                            <input type="hidden" name="action" value="delete">
                                            <input type="hidden" name="id" value="<?= $p['id'] ?>">
                                            <button type="submit" class="btn btn-danger btn-sm" style="padding:4px 7px;font-size:.7rem;" title="Hapus"><i class="fas fa-trash"></i></button>
                                        </form>
                                    </div>
                                </td>
                            </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
            <?php endif; ?>
        </div>

        <!-- Right: Map -->
        <div class="pm-map-card animate-item">
            <div class="pm-map-header"><i class="fas fa-map" style="color:var(--primary);"></i> Peta Lokasi</div>
            <div class="pm-map-body" id="adminMap"></div>
        </div>
    </div>
</main>

<!-- Add/Edit Modal -->
<div class="modal-overlay" id="formModal">
    <div class="modal" style="max-width:700px;">
        <div class="modal-header">
            <h3 class="modal-title" id="formModalTitle">Tambah Penempatan</h3>
            <button class="modal-close" onclick="closeModal('formModal')">&times;</button>
        </div>
        <form method="POST" action="">
            <input type="hidden" name="action" id="formAction" value="add">
            <input type="hidden" name="id" id="formId">
            <div class="modal-body">
                <div class="form-group" style="position:relative;">
                    <label class="form-label text-primary" style="font-weight:700;"><i class="fas fa-search-location" style="margin-right:6px;"></i>Cari Lokasi / Perusahaan di Peta</label>
                    <div style="display:flex; gap:8px;">
                        <input type="text" id="fSearchMap" class="form-control" placeholder="Cth: Epson Cikarang..." autocomplete="off">
                        <button type="button" class="btn btn-primary" style="white-space:nowrap; border-radius:var(--radius-sm);" onclick="searchOSMLocation()"><i class="fas fa-search"></i> Cari</button>
                    </div>
                    <div id="osmSearchResults" style="display:none;position:absolute;z-index:1100;background:var(--bg-card);width:100%;border:1px solid var(--border);border-radius:var(--radius-sm);max-height:220px;overflow-y:auto;margin-top:2px;box-shadow:0 4px 12px rgba(0,0,0,0.1);">
                    </div>
                </div>

                <div class="form-group">
                    <label class="form-label">Nama Perusahaan *</label>
                    <input type="text" name="nama_perusahaan" id="fNama" class="form-control" placeholder="Nama resmi perusahaan" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Alamat Lengkap *</label>
                    <textarea name="alamat" id="fAlamat" class="form-control" rows="2" placeholder="Alamat lengkap untuk referensi" required></textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Latitude *</label>
                        <input type="number" name="latitude" id="fLat" class="form-control" step="any" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Longitude *</label>
                        <input type="number" name="longitude" id="fLng" class="form-control" step="any" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Radius (meter) *</label>
                        <input type="number" name="radius_meter" id="fRadius" class="form-control" value="50" min="10"
                            required>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Klik peta untuk set koordinat:</label>
                    <div id="modalMap"
                        style="height:250px;border-radius:var(--radius-sm);overflow:hidden;border:1px solid var(--border);">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Tanggal Mulai *</label>
                        <input type="date" name="tanggal_mulai" id="fMulai" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Tanggal Selesai *</label>
                        <input type="date" name="tanggal_selesai" id="fSelesai" class="form-control" required>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Kontak Perusahaan</label>
                    <input type="text" name="kontak_perusahaan" id="fKontak" class="form-control"
                        placeholder="No. telepon">
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline" onclick="closeModal('formModal')">Batal</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Simpan</button>
            </div>
        </form>
    </div>
</div>

<script>
    const locations = <?= json_encode($placements) ?>;
    let adminMap, modalMap, modalMarker, modalCircle;

    document.addEventListener('DOMContentLoaded', () => {
        adminMap = L.map('adminMap').setView([-6.2, 106.8], 6);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap'
        }).addTo(adminMap);

        const bounds = L.latLngBounds();

        locations.forEach(loc => {
            const pos = [parseFloat(loc.latitude), parseFloat(loc.longitude)];

            L.marker(pos, {
                icon: L.divIcon({
                    html: '<div style="background:#6366f1;color:white;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:0 2px 8px rgba(99,102,241,.5);border:2px solid white;"><i class="fas fa-building"></i></div>',
                    className: '', iconSize: [30, 30], iconAnchor: [15, 15]
                })
            }).addTo(adminMap).bindPopup(`<strong>${loc.nama_perusahaan}</strong><br>${loc.alamat}<br><span style="color:#6366f1;">Radius: ${loc.radius_meter}m | ${loc.jumlah_siswa} siswa</span>`);

            L.circle(pos, {
                radius: parseInt(loc.radius_meter),
                color: '#6366f1', fillColor: '#6366f1', fillOpacity: 0.1, weight: 2, dashArray: '5, 10'
            }).addTo(adminMap);

            bounds.extend(pos);
        });

        if (locations.length > 0) {
            adminMap.fitBounds(bounds, { padding: [30, 30] });
        }
    });

    function initModalMap() {
        const lat = parseFloat(document.getElementById('fLat').value) || -6.2;
        const lng = parseFloat(document.getElementById('fLng').value) || 106.8;
        const radius = parseInt(document.getElementById('fRadius').value) || 50;

        setTimeout(() => {
            if (modalMap) {
                modalMap.remove();
                modalMap = null;
            }

            modalMap = L.map('modalMap').setView([lat, lng], 16);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap'
            }).addTo(modalMap);

            modalMarker = L.marker([lat, lng], { draggable: true }).addTo(modalMap);

            modalCircle = L.circle([lat, lng], {
                radius: radius, color: '#1c398e', fillColor: '#1c398e', fillOpacity: 0.15, weight: 2
            }).addTo(modalMap);

            // Click map to set location
            modalMap.on('click', function (e) {
                modalMarker.setLatLng(e.latlng);
                modalCircle.setLatLng(e.latlng);
                document.getElementById('fLat').value = e.latlng.lat.toFixed(8);
                document.getElementById('fLng').value = e.latlng.lng.toFixed(8);
            });

            // Drag marker
            modalMarker.on('dragend', function (e) {
                const pos = e.target.getLatLng();
                modalCircle.setLatLng(pos);
                document.getElementById('fLat').value = pos.lat.toFixed(8);
                document.getElementById('fLng').value = pos.lng.toFixed(8);
            });

            // Radius change
            document.getElementById('fRadius').addEventListener('input', function () {
                modalCircle.setRadius(parseInt(this.value) || 100);
            });
        }, 300);
    }

    async function searchOSMLocation() {
        const query = document.getElementById('fSearchMap').value;
        const resultsDiv = document.getElementById('osmSearchResults');
        
        if (!query || query.length < 3) {
            alert('Ketik minimal 3 karakter untuk mencari.');
            return;
        }
        
        resultsDiv.innerHTML = '<div style="padding:12px;text-align:center;;font-size:.85rem;color:var(--text-muted);"><i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i> Mencari di peta...</div>';
        resultsDiv.style.display = 'block';

        try {
            const res = await fetch(`osm_proxy.php?q=${encodeURIComponent(query)}`);
            const data = await res.json();
            
            if (!data || data.length === 0) {
                resultsDiv.innerHTML = '<div style="padding:12px;text-align:center;color:var(--danger);font-size:.85rem;">Lokasi tidak ditemukan. Coba kata kunci lain.</div>';
                setTimeout(() => resultsDiv.style.display = 'none', 3000);
                return;
            }

            let html = '';
            data.forEach(item => {
                const lat = parseFloat(item.lat);
                const lon = parseFloat(item.lon);
                // Safe string escaping for HTML attributes
                const display = item.display_name.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
                
                html += `<div style="padding:10px 14px; border-bottom:1px solid var(--border); cursor:pointer; font-size:.82rem; line-height:1.4; transition:background 0.2s;" 
                            onmouseover="this.style.background='rgba(99,102,241,0.08)';" 
                            onmouseout="this.style.background='transparent';"
                            onclick="selectOSMLocation(${lat}, ${lon}, '${display}')">
                            <i class="fas fa-map-marker-alt" style="margin-right:8px; color:var(--primary); font-size:.9rem;"></i> ${item.display_name}
                         </div>`;
            });
            resultsDiv.innerHTML = html;
        } catch (e) {
            resultsDiv.innerHTML = '<div style="padding:12px;text-align:center;color:var(--danger);font-size:.85rem;">Terjadi kesalahan saat menghubungi server peta.</div>';
            setTimeout(() => resultsDiv.style.display = 'none', 3000);
        }
    }

    function selectOSMLocation(lat, lng, displayName) {
        document.getElementById('osmSearchResults').style.display = 'none';
        
        // Update input fields
        document.getElementById('fLat').value = lat.toFixed(8);
        document.getElementById('fLng').value = lng.toFixed(8);
        
        // Auto-fill address if empty
        const alamatInput = document.getElementById('fAlamat');
        if (!alamatInput.value.trim()) {
            alamatInput.value = displayName;
        }
        
        // Auto-fill nama if empty
        const namaInput = document.getElementById('fNama');
        if (!namaInput.value.trim()) {
            // Pick first part of the address as realistic company name
            namaInput.value = displayName.split(',')[0];
        }

        // Update Map
        if (modalMap) {
            modalMap.setView([lat, lng], 17);
            if (modalMarker) modalMarker.setLatLng([lat, lng]);
            if (modalCircle) modalCircle.setLatLng([lat, lng]);
        }
    }

    // Hide suggestions on outside click
    document.addEventListener('click', function(e) {
        if (!e.target.closest('#fSearchMap') && !e.target.closest('#osmSearchResults')) {
            const res = document.getElementById('osmSearchResults');
            if(res) res.style.display = 'none';
        }
    });

    function openAddModal() {
        document.getElementById('formModalTitle').textContent = 'Tambah Penempatan';
        document.getElementById('formAction').value = 'add';
        document.getElementById('formId').value = '';
        document.getElementById('fNama').value = '';
        document.getElementById('fAlamat').value = '';
        document.getElementById('fLat').value = '-6.20876340';
        document.getElementById('fLng').value = '106.84559900';
        document.getElementById('fRadius').value = '100';
        document.getElementById('fMulai').value = '';
        document.getElementById('fSelesai').value = '';
        document.getElementById('fKontak').value = '';
        openModal('formModal');
        initModalMap();
    }

    function openEditModal(p) {
        document.getElementById('formModalTitle').textContent = 'Edit Penempatan';
        document.getElementById('formAction').value = 'edit';
        document.getElementById('formId').value = p.id;
        document.getElementById('fNama').value = p.nama_perusahaan;
        document.getElementById('fAlamat').value = p.alamat;
        document.getElementById('fLat').value = p.latitude;
        document.getElementById('fLng').value = p.longitude;
        document.getElementById('fRadius').value = p.radius_meter;
        document.getElementById('fMulai').value = p.tanggal_mulai;
        document.getElementById('fSelesai').value = p.tanggal_selesai;
        document.getElementById('fKontak').value = p.kontak_perusahaan || '';
        openModal('formModal');
        initModalMap();
    }
</script>

<?php include __DIR__ . '/../includes/footer.php'; ?>