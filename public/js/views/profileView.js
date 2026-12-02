import { api } from '../api.js';
import { showToast } from '../utils.js';

export async function renderProfileView(container, { user, profile, onBack, onProfileSaved }) {
  const currentRole = profile?.role || 'customer';
  const roleLabel =
    currentRole === 'super_admin'
      ? 'SUPER ADMIN'
      : currentRole === 'admin'
        ? 'ADMIN'
        : 'CUSTOMER';
  const badgeClass =
    currentRole === 'super_admin'
      ? 'badge-blue'
      : currentRole === 'admin'
        ? 'badge-teal'
        : 'badge-gray';

  const fullName = profile?.fullName || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Pengguna';
  const avatarUrl = profile?.avatarUrl || user?.user_metadata?.avatar_url || '';
  const phone = profile?.phone || '';
  const initials = fullName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  container.innerHTML = `
    <div class="profile-shell" style="display:flex; flex-direction:column; gap:18px;">
      <div class="card profile-card">
        <div class="profile-header">
          <div class="ig-ring ig-ring-lg">
            ${
              avatarUrl
                ? `<img src="${avatarUrl}" alt="${fullName}" class="profile-avatar-img" referrerpolicy="no-referrer" />`
                : `<div class="ig-logo-inner">${initials || 'TA'}</div>`
            }
          </div>
          <div>
            <h2 class="profile-name">${fullName}</h2>
            <p class="profile-email">${user?.email || '-'}</p>
            <span class="badge ${badgeClass}">Role Aktif: ${roleLabel}</span>
          </div>
          <div style="margin-left:auto;">
            <button type="button" id="btn-back-from-profile" class="btn btn-outline btn-sm">← Kembali</button>
          </div>
        </div>

        <form id="form-profile-settings" class="profile-form">
          <div class="grid-2">
            <div class="form-group">
              <label for="prof-name">Nama Lengkap</label>
              <input type="text" id="prof-name" value="${fullName}" required />
            </div>
            <div class="form-group">
              <label for="prof-phone">Nomor HP / WhatsApp</label>
              <input type="text" id="prof-phone" value="${phone}" placeholder="08xxxxxxxxxx" />
            </div>
          </div>

          <div class="form-group" style="margin-top:14px;">
            <label>Status Role Akun</label>
            <div class="info-banner">
              Role Anda saat ini adalah <strong>${roleLabel}</strong>.
              ${
                currentRole === 'super_admin'
                  ? 'Sebagai Super Admin, Anda dapat mengatur role akun Customer/Admin melalui ikon ⚙️ Pengaturan di header.'
                  : 'Hanya <strong>Super Admin</strong> yang dapat mengubah role akun.'
              }
            </div>
          </div>

          <div class="profile-actions">
            <button type="submit" class="btn btn-primary">Simpan Profil</button>
          </div>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#btn-back-from-profile')?.addEventListener('click', () => {
    if (typeof onBack === 'function') onBack();
  });

  container.querySelector('#form-profile-settings')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nextName = container.querySelector('#prof-name').value.trim();
    const nextPhone = container.querySelector('#prof-phone').value.trim();

    try {
      const res = await api.saveProfile({
        id: user.id,
        email: user.email,
        fullName: nextName,
        avatarUrl,
        phone: nextPhone,
        requesterId: user.id,
      });
      showToast('Profil berhasil disimpan.', 'success');
      onProfileSaved(res.profile);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
