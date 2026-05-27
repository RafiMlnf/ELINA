<?php
/**
 * Login Page
 */
require_once __DIR__ . '/../config/auth.php';

// Already logged in? Redirect
if (isLoggedIn()) {
    header('Location: ' . getDashboardUrl());
    exit;
}

$error = '';
$flash = getFlash();
if ($flash) {
    // Apabila ada flash message, tampung ke variabel error supaya tampil
    $error = $flash['message'];
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // ...
    $nisn = trim($_POST['nisn'] ?? '');
    $password = $_POST['password'] ?? '';

    if (empty($nisn) || empty($password)) {
        $error = 'NISN dan password harus diisi.';
    } else {
        // Pass NISN directly to loginUser
        // logic in loginUser will handle looking up by NISN
        if (loginUser($nisn, $password)) {
            // Only allow siswa to login here
            if ($_SESSION['role'] !== 'siswa') {
                session_unset();
                session_destroy();
                session_start();
                $error = 'Akun Admin/Operator tidak bisa login di sini. <a href="' . BASE_URL . '/admin/login.php" style="color:var(--primary-light);text-decoration:underline;">Login Admin →</a>';
            } else {
                header('Location: ' . getDashboardUrl());
                exit;
            }
        } else {
            $error = 'NISN atau password salah.';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="Login ke ELINA — Sistem Monitoring Prakerin SMKN 2 Garut">
    <title>Login —
        <?= APP_NAME ?>
    </title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" />
    <link rel="stylesheet" href="<?= BASE_URL ?>/assets/css/style.css">
    <link rel="stylesheet" href="<?= BASE_URL ?>/assets/css/tailwind.css">
</head>

<body>
    <div class="flex flex-col md:flex-row min-h-screen">
        <!-- Left: Form -->
        <div class="flex-1 flex items-center justify-center p-8 md:p-10 bg-white">
            <div class="w-full max-w-[400px]">
                <div class="flex justify-center md:justify-start mb-6">
                    <img src="<?= BASE_URL ?>/assets/img/logoELINA.svg" alt="Logo" class="brand-logo h-[150px] w-auto">
                </div>
                <h1 class="text-[1.8rem] font-extrabold text-[#0f172a] mb-1.5 text-center md:text-left">Selamat Datang</h1>
                <p class="text-[#64748b] text-[0.9rem] mb-8 text-center md:text-left">Masuk ke akun siswa untuk memulai</p>

                <?php if ($error): ?>
                    <div class="p-4 mb-5 text-sm text-red-800 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3">
                        <i class="fas fa-exclamation-circle text-base"></i>
                        <span><?= $error ?></span>
                    </div>
                <?php endif; ?>

                <form method="POST" action="" id="loginForm">
                    <div class="mb-5">
                        <label class="block text-[0.82rem] font-semibold text-[#334155] mb-2 tracking-[0.02em]">NISN</label>
                        <div class="relative">
                            <i class="fas fa-id-card absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8] text-[0.9rem]"></i>
                            <input type="text" name="nisn" class="w-full pl-[42px] pr-4 h-12 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-[0.9rem] transition-all duration-300 outline-none focus:border-primary focus:bg-white focus:shadow-[0_0_0_3px_rgba(28,57,142,0.1)]"
                                placeholder="Masukkan NISN" value="<?= htmlspecialchars($_POST['nisn'] ?? '') ?>"
                                required autofocus id="loginNisn" pattern="\d*" inputmode="numeric"
                                maxlength="10" oninput="this.value = this.value.replace(/[^0-9]/g, '').slice(0, 10);">
                        </div>
                    </div>

                    <div class="mb-6">
                        <label class="block text-[0.82rem] font-semibold text-[#334155] mb-2 tracking-[0.02em]">Password</label>
                        <div class="relative">
                            <i class="fas fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8] text-[0.9rem]"></i>
                            <input type="password" name="password" class="w-full pl-[42px] pr-[44px] h-12 rounded-xl border-[1.5px] border-[#e2e8f0] bg-[#f8fafc] text-[0.9rem] transition-all duration-300 outline-none focus:border-primary focus:bg-white focus:shadow-[0_0_0_3px_rgba(28,57,142,0.1)]"
                                placeholder="Masukkan password" required id="loginPassword">
                            <button type="button" onclick="togglePasswordVisibility(this)"
                                class="absolute right-3.5 top-1/2 -translate-y-1/2 bg-none border-none text-[#94a3b8] cursor-pointer hover:text-primary transition-colors">
                                <i class="fas fa-eye"></i>
                            </button>
                        </div>
                    </div>

                    <button type="submit" class="w-full h-12 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-[0.95rem] inline-flex items-center justify-center gap-2 transition-all duration-300 shadow-[0_4px_12px_rgba(28,57,142,0.25)] hover:-translate-y-[1px] active:translate-y-0" id="loginBtn">
                        <i class="fas fa-sign-in-alt"></i> Masuk
                    </button>
                </form>

                <!-- Tombol Login Google -->
                <div class="mt-[15px] text-center">
                    <p class="text-[0.85rem] text-[#64748b] mb-3 relative">
                        <span class="bg-white px-2.5 relative z-10">Atau masuk dengan</span>
                        <span class="absolute left-0 top-1/2 w-full h-[1px] bg-[#e2e8f0] z-0"></span>
                    </p>
                    <a href="<?= BASE_URL ?>/auth/google_login.php"
                        class="flex items-center justify-center gap-2.5 w-full h-12 rounded-xl border-[1.5px] border-[#e2e8f0] bg-white text-[0.95rem] font-semibold text-[#334155] transition-all duration-200 hover:bg-[#f8fafc] hover:border-[#cbd5e1]">
                        <img src="https://www.google.com/favicon.ico" alt="Google" class="w-5 h-5">
                        Google Workspace
                    </a>
                </div>

                <div class="text-center mt-5 text-[0.85rem] text-[#64748b]">
                    Belum punya akun? <a href="<?= BASE_URL ?>/auth/register.php"
                        class="text-primary font-semibold hover:underline">Daftar di sini</a>
                </div>

                <div class="text-center mt-5 pt-4 border-t border-[#e2e8f0]">
                    <a href="<?= BASE_URL ?>/admin/login.php"
                        class="text-[0.8rem] text-[#94a3b8] inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                        <i class="fas fa-shield-alt"></i>Login sebagai Pembina
                    </a>
                </div>
            </div>
        </div>

        <!-- Right: Branding -->
        <div class="hidden md:flex flex-1 bg-primary items-center justify-center relative overflow-hidden">
            <div class="absolute inset-0 z-10">
                <div class="absolute rounded-full opacity-[0.12] blur-[60px] w-[300px] h-[300px] bg-white -top-[50px] -right-[50px] animate-float"></div>
                <div class="absolute rounded-full opacity-[0.12] blur-[60px] w-[250px] h-[250px] bg-[#c4b5fd] -bottom-[40px] -left-[40px] animate-float-reverse"></div>
                <div class="absolute rounded-full opacity-[0.12] blur-[60px] w-[200px] h-[200px] bg-white top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-float-slow"></div>
            </div>
            <div class="relative z-20 text-center p-10 text-white flex flex-col items-center">
                <h2 class="text-[2.5rem] font-extrabold text-white mb-3 leading-[1.2]">ELINA</h2>
                <div class="w-[60px] h-1 bg-white/30 mb-6 rounded-[2px]"></div>
                <p class="text-[1.1rem] text-white/90 leading-[1.6] max-w-[360px] mb-10">
                    Sistem informasi monitoring Praktik Kerja Industri SMKN 2 Garut untuk efisiensi dan transparansi kegiatan siswa.
                </p>

                <div class="grid grid-cols-3 gap-5 max-w-[400px]">
                    <div class="text-center p-4 bg-white/10 rounded-xl backdrop-blur-[5px] transition-transform duration-300 hover:scale-105">
                        <i class="fas fa-map-marked-alt text-[1.5rem] text-white mb-2"></i>
                        <div class="text-[0.75rem] text-white/80 font-medium">Presensi Lokasi</div>
                    </div>
                    <div class="text-center p-4 bg-white/10 rounded-xl backdrop-blur-[5px] transition-transform duration-300 hover:scale-105">
                        <i class="fas fa-book-open text-[1.5rem] text-white mb-2"></i>
                        <div class="text-[0.75rem] text-white/80 font-medium">Jurnal Harian</div>
                    </div>
                    <div class="text-center p-4 bg-white/10 rounded-xl backdrop-blur-[5px] transition-transform duration-300 hover:scale-105">
                        <i class="fas fa-chart-line text-[1.5rem] text-white mb-2"></i>
                        <div class="text-[0.75rem] text-white/80 font-medium">Laporan Aktivitas</div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script>
        function togglePasswordVisibility(btn) {
            const input = btn.parentElement.querySelector('input');
            const icon = btn.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.replace('fa-eye', 'fa-eye-slash');
            } else {
                input.type = 'password';
                icon.classList.replace('fa-eye-slash', 'fa-eye');
            }
        }
    </script>
</body>

</html>