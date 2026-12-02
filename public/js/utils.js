export function formatRupiah(amount) {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

const STATUS_BADGE_MAP = {
  terverifikasi: ['Pembayaran Terverifikasi', 'badge-green'],
  menunggu_verifikasi: ['Menunggu Verifikasi', 'badge-amber'],
  belum_bayar: ['Belum Bayar', 'badge-red'],
  ditolak: ['Ditolak', 'badge-red'],
  siap_checkin: ['Siap Check-in (PIN Aktif)', 'badge-green'],
  checked_in: ['Sudah Check-in', 'badge-blue'],
  pemeriksaan_ob: ['Pemeriksaan OB', 'badge-amber'],
  penyelesaian_tagihan: ['Penyelesaian Tagihan', 'badge-amber'],
  selesai: ['Selesai', 'badge-teal'],
  dibatalkan: ['Dibatalkan', 'badge-red'],
  menunggu_pembayaran: ['Menunggu Pembayaran', 'badge-amber'],
  belum_dikerjakan: ['Belum Dikerjakan', 'badge-amber'],
  dalam_proses: ['Dalam Proses', 'badge-blue'],
  tersedia: ['Tersedia', 'badge-green'],
  terisi: ['Terisi', 'badge-blue'],
  maintenance: ['Maintenance', 'badge-amber'],
};

export function renderBadge(status) {
  const [label, cls] = STATUS_BADGE_MAP[status] || [status, 'badge-blue'];
  return `<span class="badge ${cls}">${label}</span>`;
}

export function initMobileSidebarDrawer(container, panelLabel = 'MENU') {
  const layout = container.querySelector('.portal-layout');
  const sidebar = container.querySelector('.sidebar');
  if (!layout || !sidebar) return;

  const activeItem = sidebar.querySelector('.nav-item.active');
  const activeText = activeItem ? activeItem.textContent.trim() : panelLabel;

  const topDrawerBar = document.createElement('div');
  topDrawerBar.className = 'mobile-drawer-bar';
  topDrawerBar.innerHTML = `
    <button type="button" class="btn-hamburger" aria-label="Buka Menu">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
        <line x1="3" y1="6" x2="21" y2="6"></line>
        <line x1="3" y1="12" x2="21" y2="12"></line>
        <line x1="3" y1="18" x2="21" y2="18"></line>
      </svg>
    </button>
    <div class="mobile-drawer-meta">
      <span class="mobile-drawer-panel">${panelLabel}</span>
      <span class="mobile-drawer-active">${activeText}</span>
    </div>
  `;

  const backdrop = document.createElement('div');
  backdrop.className = 'sidebar-backdrop';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'sidebar-close-btn';
  closeBtn.setAttribute('aria-label', 'Tutup Menu');
  closeBtn.textContent = '✕';
  sidebar.prepend(closeBtn);

  container.insertBefore(topDrawerBar, layout);
  container.appendChild(backdrop);

  const openDrawer = () => {
    sidebar.classList.add('open');
    backdrop.classList.add('open');
  };

  const closeDrawer = () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
  };

  topDrawerBar.querySelector('.btn-hamburger')?.addEventListener('click', () => {
    if (sidebar.classList.contains('open')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  });

  backdrop.addEventListener('click', closeDrawer);
  closeBtn.addEventListener('click', closeDrawer);
  sidebar.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', closeDrawer);
  });
}
