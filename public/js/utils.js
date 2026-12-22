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
  menunggu_verifikasi: ['Menunggu Validasi Finance', 'badge-amber'],
  belum_bayar: ['Belum Bayar', 'badge-red'],
  ditolak: ['Ditolak Finance', 'badge-red'],
  persiapan_ob: ['Persiapan OB', 'badge-amber'],
  siap_checkin: ['Kamar Ready', 'badge-green'],
  checked_in: ['Sudah Check-in', 'badge-blue'],
  pemeriksaan_ob: ['OB Pengembalian Kunci', 'badge-amber'],
  penyelesaian_tagihan: ['Menunggu Bayar Pergantian', 'badge-amber'],
  selesai: ['Check-out Selesai', 'badge-teal'],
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

export function compressProofToDataUrl(file, maxWidth = 960, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('File bukti bayar harus berupa gambar yang valid.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca file bukti bayar.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Timeline monitoring proses dari awal sampai akhir.
 * Icon hitam putih (pending) untuk proses belum berjalan, icon berwarna (active/done) untuk proses berjalan/selesai.
 * Jika ada biaya pergantian dari OB saat check-out, otomatis menambahkan tahap Bayar Pergantian & Validasi Ganti.
 */
export function renderProcessTimeline(reservation, paymentOrPayments = null, obTasks = []) {
  if (!reservation) return '';
  const allPayments = Array.isArray(paymentOrPayments)
    ? paymentOrPayments.filter((p) => p.reservationId === reservation.id)
    : paymentOrPayments
      ? [paymentOrPayments]
      : [];
  const basePayment = allPayments.find((p) => !String(p.method || '').toLowerCase().includes('pergantian')) || allPayments[0] || null;
  const replacementPayment = allPayments.find((p) => String(p.method || '').toLowerCase().includes('pergantian')) || null;

  const st = reservation.status;
  const paySt = reservation.paymentStatus;
  const hasUpload = Boolean(basePayment) || paySt === 'menunggu_verifikasi' || paySt === 'terverifikasi';
  const financeDone = paySt === 'terverifikasi';
  const prepTask = obTasks.find((t) => t.reservationId === reservation.id && t.type === 'cleaning_persiapan');
  const obPrepDone =
    Boolean(reservation.roomCleaned) ||
    prepTask?.status === 'selesai' ||
    ['siap_checkin', 'checked_in', 'pemeriksaan_ob', 'penyelesaian_tagihan', 'selesai'].includes(st);
  const readyOrCheckedIn = ['siap_checkin', 'checked_in', 'pemeriksaan_ob', 'penyelesaian_tagihan', 'selesai'].includes(st);
  const checkedInDone = ['checked_in', 'pemeriksaan_ob', 'penyelesaian_tagihan', 'selesai'].includes(st);
  const checkoutStarted =
    ['pemeriksaan_ob', 'penyelesaian_tagihan', 'selesai'].includes(st) ||
    (Array.isArray(reservation.checkedOutGuests) && reservation.checkedOutGuests.length > 0);
  const coObTask = obTasks.find((t) => t.reservationId === reservation.id && t.type === 'pemeriksaan_checkout');
  const coObDone = st === 'selesai' || st === 'penyelesaian_tagihan' || coObTask?.status === 'selesai';

  const hasExtraCharge =
    Number(reservation.extraCharges) > 0 ||
    Number(coObTask?.damageFee) > 0 ||
    Boolean(replacementPayment) ||
    st === 'penyelesaian_tagihan';
  const repUploaded = Boolean(replacementPayment) && ['menunggu_verifikasi', 'terverifikasi'].includes(replacementPayment.status);
  const repVerified = replacementPayment?.status === 'terverifikasi' || (hasExtraCharge && st === 'selesai');

  const steps = [
    { icon: '📝', label: 'Booking', state: 'done' },
    {
      icon: '📤',
      label: 'Bukti Bayar',
      state: hasUpload ? 'done' : st === 'menunggu_pembayaran' ? 'active' : 'pending',
    },
    {
      icon: '💼',
      label: 'Validasi Finance',
      state: financeDone ? 'done' : st === 'menunggu_verifikasi' ? 'active' : 'pending',
    },
    {
      icon: '🧹',
      label: 'Persiapan OB',
      state: obPrepDone ? 'done' : st === 'persiapan_ob' ? 'active' : 'pending',
    },
    {
      icon: '🔑',
      label: 'Kamar Ready',
      state: checkedInDone ? 'done' : readyOrCheckedIn ? 'active' : 'pending',
    },
    {
      icon: '🚪',
      label: 'Check-out',
      state: st === 'selesai' || coObDone ? 'done' : checkoutStarted ? 'active' : 'pending',
    },
    {
      icon: '🧽',
      label: 'OB Cek & Bersih',
      state: coObDone ? 'done' : st === 'pemeriksaan_ob' ? 'active' : 'pending',
    },
  ];

  if (hasExtraCharge) {
    steps.push(
      {
        icon: '💸',
        label: 'Bayar Ganti',
        state: repVerified || repUploaded ? 'done' : st === 'penyelesaian_tagihan' ? 'active' : 'pending',
      },
      {
        icon: '🧾',
        label: 'Validasi Ganti',
        state: repVerified ? 'done' : replacementPayment?.status === 'menunggu_verifikasi' ? 'active' : 'pending',
      },
    );
  }

  steps.push({
    icon: '🗝️',
    label: 'Serah Terima Kunci',
    state: st === 'selesai' ? 'done' : 'pending',
  });

  return `
    <div class="process-timeline" aria-label="Timeline Proses Kamar ${reservation.roomId}">
      ${steps
        .map(
          (step, idx) => `
          <div class="pt-step pt-${step.state}">
            <div class="pt-icon" title="${step.label}">${step.icon}</div>
            <div class="pt-label">${step.label}</div>
          </div>
          ${idx < steps.length - 1 ? `<div class="pt-connector ${step.state === 'done' ? 'done' : ''}"></div>` : ''}
        `,
        )
        .join('')}
    </div>
  `;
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
