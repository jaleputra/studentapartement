import { api, withLoading } from '../api.js';
import { showToast } from '../utils.js';

export function renderLoginView(container, supabaseClient, { mode = 'admin', logoUrl = '/images/logo-takumi.svg', onBackHome, onDirectAuthSuccess } = {}) {
  const isCustomerMode = mode === 'customer';
  const resolvedLogo = logoUrl || '/images/logo-takumi.svg';
  container.innerHTML = `
    <div class="auth-shell">
      <div class="auth-split-card">
        <div class="auth-side-visual">
          <div class="auth-side-badge">${isCustomerMode ? 'PORTAL PENGHUNI' : 'PORTAL PENGELOLA'}</div>
          <img src="${resolvedLogo}" alt="Logo Student Apartment Takumi" style="width:68px; height:68px; object-fit:contain; border-radius:18px; margin-bottom:14px; box-shadow:0 6px 18px rgba(146,64,14,0.14);" />
          <h2>Student Apartment Takumi</h2>
          <p>${
            isCustomerMode
              ? 'Daftarkan email &amp; password Anda lalu langsung masuk untuk memesan kamar dan memantau orderan pribadi Anda.'
              : 'Kelola hunian harian & bulanan, verifikasi pembayaran QRIS, pengeluaran asrama, dan pengaturan kamar dalam satu tempat.'
          }</p>
          <ul class="auth-side-list">
            <li>✓ Pilih kamar langsung dari denah lantai</li>
            <li>✓ Pembayaran QRIS &amp; PIN Smart Door</li>
            <li>✓ Dashboard pribadi khusus orderan Anda</li>
          </ul>
        </div>

        <div class="auth-form-panel">
          <div class="auth-panel-head">
            <h1 class="auth-title">${isCustomerMode ? 'Masuk / Daftar Customer' : 'Login Admin'}</h1>
            <p class="auth-subtitle">${
              isCustomerMode
                ? 'Silakan daftar atau langsung masuk dengan email dan password Anda.'
                : 'Masukkan email dan password akun pengelola Anda.'
            }</p>
          </div>

          <div id="auth-confirm-banner" class="info-banner hidden" style="margin-bottom:12px; font-size:12.5px;">
            <div>📧 <strong>Cek Email Anda!</strong> Link konfirmasi pendaftaran sudah dikirim ke email Anda. Klik link konfirmasi tersebut, lalu kembali ke sini untuk klik <strong>Masuk</strong>.</div>
            <button type="button" id="btn-resend-confirm" class="btn btn-outline btn-sm" style="margin-top:8px;">
              Kirim Ulang Email Konfirmasi
            </button>
          </div>

          <form id="form-email-auth" class="auth-form-modern">
            <div class="form-group">
              <label for="auth-email">Email</label>
              <input type="email" id="auth-email" placeholder="contoh: nama@email.com" autocomplete="email" required />
            </div>

            <div class="form-group">
              <label for="auth-password">Password</label>
              <div class="password-input-wrap">
                <input type="password" id="auth-password" placeholder="Masukkan password (min. 6 karakter)" minlength="6" autocomplete="current-password" required />
                <button type="button" id="btn-toggle-pass" class="btn-pass-eye" aria-label="Tampilkan password" title="Tampilkan / Sembunyikan Password">
                  👁️
                </button>
              </div>
            </div>

            <button type="submit" class="btn btn-cozy" style="width:100%; padding:11px 16px; font-size:14.5px;">
              🔐 ${isCustomerMode ? 'Masuk & Lanjut Check-in' : 'Masuk ke Panel Admin'}
            </button>

            <button type="button" id="btn-email-signup" class="btn btn-outline" style="width:100%; padding:10px 16px;">
              Daftar Akun Baru &amp; Langsung Masuk
            </button>
          </form>

          <p class="auth-footnote">
            Super Admin adalah <strong>jaleputra69@gmail.com</strong>. Akun baru otomatis terdaftar sebagai <strong>Customer</strong> hingga diubah menjadi <strong>Admin</strong> oleh Super Admin.
          </p>

          <button type="button" id="btn-login-back-home" class="btn btn-outline btn-sm" style="margin-top:14px; width:100%;">
            ← Kembali ke Halaman Utama
          </button>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-toggle-pass')?.addEventListener('click', () => {
    const passInput = container.querySelector('#auth-password');
    if (!passInput) return;
    passInput.type = passInput.type === 'password' ? 'text' : 'password';
  });

  container.querySelector('#btn-login-back-home')?.addEventListener('click', () => {
    if (typeof onBackHome === 'function') onBackHome();
  });

  const formatAuthError = (msg = '') => {
    const lower = String(msg).toLowerCase();
    if (lower.includes('email rate limit')) {
      return 'Supabase masih mengirim email konfirmasi dan batasnya tercapai. Pastikan "Confirm email" sudah dimatikan di Supabase (Authentication -> Providers -> Email).';
    }
    if (lower.includes('email not confirmed')) {
      return 'Akun masih menunggu konfirmasi email di Supabase. Matikan "Confirm email" di Supabase atau konfirmasi lewat inbox.';
    }
    if (lower.includes('invalid login credentials')) {
      return 'Email atau password salah.';
    }
    if (lower.includes('user already registered')) {
      return 'Email ini sudah terdaftar. Silakan langsung klik Masuk.';
    }
    return msg || 'Terjadi kesalahan autentikasi.';
  };

  container.querySelector('#form-email-auth')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const email = container.querySelector('#auth-email').value.trim();
    const password = container.querySelector('#auth-password').value;
    if (submitBtn) submitBtn.disabled = true;
    try {
      await withLoading(async () => {
        if (supabaseClient) {
          const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
          if (!error) {
            showToast('Berhasil masuk!', 'success');
            return;
          }
          try {
            const direct = await api.directLogin({ email, password });
            if (typeof onDirectAuthSuccess === 'function') {
              await onDirectAuthSuccess(direct.session, direct.profile);
            }
            showToast('Berhasil masuk!', 'success');
            return;
          } catch {
            showToast(formatAuthError(error.message), 'error');
            return;
          }
        }
        const direct = await api.directLogin({ email, password });
        if (typeof onDirectAuthSuccess === 'function') {
          await onDirectAuthSuccess(direct.session, direct.profile);
        }
        showToast('Berhasil masuk!', 'success');
      }, 'Sedang masuk...');
    } catch (err) {
      showToast(formatAuthError(err.message), 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  container.querySelector('#btn-email-signup')?.addEventListener('click', async (e) => {
    const email = container.querySelector('#auth-email').value.trim();
    const password = container.querySelector('#auth-password').value;
    if (!email || password.length < 6) {
      showToast('Isi email dan password minimal 6 karakter.', 'error');
      return;
    }
    const btn = e.currentTarget;
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Memproses pendaftaran...';
    try {
      await withLoading(async () => {
        if (supabaseClient) {
          const { data, error } = await supabaseClient.auth.signUp({ email, password });
          if (!error && data?.session) {
            showToast('Akun berhasil dibuat & langsung masuk!', 'success');
            return;
          }
          if (!error && data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            showToast('Email sudah terdaftar. Silakan langsung Masuk atau gunakan email lain.', 'info');
            return;
          }
        }
        const direct = await api.directRegister({ email, password });
        if (typeof onDirectAuthSuccess === 'function') {
          await onDirectAuthSuccess(direct.session, direct.profile);
        }
        showToast('Akun berhasil dibuat & langsung masuk!', 'success');
      }, 'Mendaftarkan akun...');
    } catch (err) {
      showToast(formatAuthError(err.message), 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });

  container.querySelector('#btn-resend-confirm')?.addEventListener('click', async (e) => {
    if (!supabaseClient) {
      showToast('Konfigurasi Supabase belum tersedia.', 'error');
      return;
    }
    const email = container.querySelector('#auth-email').value.trim();
    if (!email) {
      showToast('Masukkan email Anda terlebih dahulu.', 'error');
      return;
    }
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const { error } = await supabaseClient.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        showToast(formatAuthError(error.message), 'error');
      } else {
        showToast('Email konfirmasi berhasil dikirim ulang. Cek inbox/spam Anda.', 'success');
      }
    } finally {
      btn.disabled = false;
    }
  });
}
