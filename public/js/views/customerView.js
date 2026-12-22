import { api } from '../api.js';
import { compressProofToDataUrl, formatRupiah, initMobileSidebarDrawer, renderBadge, renderProcessTimeline, showToast } from '../utils.js';

const todayStr = new Date().toISOString().slice(0, 10);
const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

const state = {
  tab: 'dashboard', // dashboard | checkin-harian | checkin-bulanan | checkout | pricing
  currentUser: null,
  qrToken: null,
  activeReservationId: null,
  gender: '', // '' | 'putra' | 'putri'
  selectedRoomId: null,
  occupants: 1,
  checkInDate: todayStr,
  checkOutDate: tomorrowStr,
  durationMonths: 1,
  dailyStep: 2, // 2: Pilih Tanggal & Kamar | 3: Isi Data Diri
};

export function setCustomerTab(tabName) {
  state.tab = tabName || 'checkin-harian';
  state.dailyStep = 2;
}

export async function renderCustomerView(container, currentUser = state.currentUser) {
  if (currentUser) state.currentUser = currentUser;
  const [{ reservations }, { rooms }, { pricing, dormSettings }, { payments }, { tasks: obTasks }] = await Promise.all([
    api.getReservations(state.currentUser),
    api.getRooms(),
    api.getPricing(),
    api.getPayments().catch(() => ({ payments: [] })),
    api.getObTasks().catch(() => ({ tasks: [] })),
  ]);

  const activeRes =
    reservations.find((r) => r.id === state.activeReservationId) ||
    reservations.find((r) => r.status !== 'selesai' && r.status !== 'dibatalkan') ||
    reservations[0];

  container.innerHTML = `
    <div class="portal-layout">
      <aside class="sidebar">
        <div class="sidebar-header">PORTAL PENGHUNI</div>
        <button class="nav-item ${state.tab === 'dashboard' ? 'active' : ''}" data-tab="dashboard">🏠 Dashboard</button>
        <button class="nav-item ${state.tab === 'checkin-harian' ? 'active' : ''}" data-tab="checkin-harian">📅 Check-in Harian</button>
        <button class="nav-item ${state.tab === 'checkin-bulanan' ? 'active' : ''}" data-tab="checkin-bulanan">🗓️ Check-in Bulanan</button>
        <button class="nav-item ${state.tab === 'checkout' ? 'active' : ''}" data-tab="checkout">🚪 Check-out</button>
        <button class="nav-item ${state.tab === 'pricing' ? 'active' : ''}" data-tab="pricing">💰 Harga &amp; Ketentuan</button>
      </aside>

      <section class="content-area" id="customer-content"></section>
    </div>
  `;

  initMobileSidebarDrawer(container, 'PORTAL PENGHUNI');

  container.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      renderCustomerView(container);
    });
  });

  const content = container.querySelector('#customer-content');

  if (state.tab === 'dashboard') {
    renderDashboard(content, activeRes, reservations, container, payments, obTasks, dormSettings);
  } else if (state.tab === 'checkin-harian') {
    renderCheckinWizard(content, 'harian', rooms, reservations, pricing, dormSettings, container);
  } else if (state.tab === 'checkin-bulanan') {
    renderCheckinWizard(content, 'bulanan', rooms, reservations, pricing, dormSettings, container);
  } else if (state.tab === 'checkout') {
    renderCheckoutTab(content, reservations, container);
  } else {
    renderPricingTab(content, pricing);
  }
}

function renderDashboard(content, activeRes, reservations, rootContainer, payments = [], obTasks = [], dormSettings = null) {
  const isCompleted = activeRes?.status === 'selesai';
  const isPinUnlocked = Boolean(
    activeRes &&
    activeRes.smartDoorPin &&
    ['siap_checkin', 'checked_in'].includes(activeRes.status),
  );
  const replacementPayment = activeRes
    ? payments.find((p) => p.reservationId === activeRes.id && String(p.method || '').toLowerCase().includes('pergantian'))
    : null;
  const coObTask = activeRes
    ? obTasks.find((t) => t.reservationId === activeRes.id && t.type === 'pemeriksaan_checkout')
    : null;
  const needsReplacementPay = Boolean(
    activeRes &&
    activeRes.status === 'penyelesaian_tagihan' &&
    Number(activeRes.extraCharges) > 0,
  );
  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Halo, ${activeRes ? activeRes.residentName : 'Penghuni'} 👋</h2>
          <div style="color: var(--muted); font-size: 14px;">Selamat datang di Student Apartment</div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" id="go-harian">+ Check-in Harian</button>
          <button class="btn btn-teal btn-sm" id="go-bulanan">+ Check-in Bulanan</button>
        </div>
      </div>

      ${activeRes ? `
        <div class="grid-2" style="align-items: center;">
          <div>
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
              <span class="badge ${isCompleted ? 'badge-teal' : 'badge-blue'}">${isCompleted ? 'Check-out Selesai' : `Reservasi Aktif (${activeRes.rentalType.toUpperCase()})`}</span>
              ${renderBadge(activeRes.paymentStatus)}
              ${renderBadge(activeRes.status)}
            </div>
            <h3 style="margin: 0 0 8px; font-size: 24px; color: var(--navy);">Kamar ${activeRes.roomId} (${activeRes.roomType.toUpperCase()})</h3>
            <div style="font-size: 14px; color: var(--muted); display:grid; gap:4px;">
              <div>📅 Check-in: <strong>${activeRes.checkInDate} (${activeRes.checkInTime})</strong></div>
              <div>📅 Check-out: <strong>${activeRes.checkOutDate} (${activeRes.checkOutTime})</strong></div>
              <div>👥 Penghuni: <strong>${activeRes.occupants} orang</strong> • Total: <strong>${formatRupiah(activeRes.totalPrice)}</strong></div>
              ${Number(activeRes.extraCharges) > 0 ? `<div>💸 Biaya Pergantian: <strong>${formatRupiah(activeRes.extraCharges)}</strong> ${isCompleted ? '<span class="badge badge-green">Lunas &amp; Divalidasi Finance</span>' : ''}</div>` : ''}
            </div>

            <div style="display:flex; gap:10px; margin-top:16px; flex-wrap:wrap;">
              ${isCompleted ? `
                <span class="badge badge-teal" style="padding:8px 12px; font-size:13px;">✅ Check-out Selesai — Kunci Sudah Diserahterimakan</span>
              ` : isPinUnlocked && activeRes.status === 'siap_checkin' ? `
                <button class="btn btn-primary" id="btn-enter-pin">🔐 Check-in Sekarang (PIN: ${activeRes.smartDoorPin})</button>
                <button class="btn btn-outline" id="btn-go-checkout">🚪 Ajukan Check-out</button>
              ` : activeRes.status === 'checked_in' ? `
                <span class="badge badge-blue" style="padding:8px 12px;">✅ Sedang Menghuni Kamar</span>
                <button class="btn btn-outline" id="btn-go-checkout">🚪 Ajukan Check-out</button>
              ` : activeRes.status === 'penyelesaian_tagihan' ? `
                <span class="badge badge-amber" style="padding:8px 12px;">💸 Menunggu Pembayaran / Validasi Biaya Pergantian</span>
              ` : activeRes.status === 'pemeriksaan_ob' ? `
                <span class="badge badge-amber" style="padding:8px 12px;">🧽 Proses Pemeriksaan Check-out oleh OB</span>
              ` : `
                <button class="btn btn-primary" disabled>🔒 ${activeRes.status === 'persiapan_ob' ? 'Menunggu Persiapan OB' : 'PIN Menunggu Validasi Finance &amp; OB'}</button>
              `}
            </div>
          </div>

          ${isCompleted ? `
            <div class="pin-box" style="background:linear-gradient(135deg, #0f766e, #16a34a);">
              <div style="font-size:13px; opacity:0.95;">Status Reservasi Kamar ${activeRes.roomId}</div>
              <div class="pin-code" style="font-size:24px; letter-spacing:2px;">CHECK-OUT SELESAI</div>
              <div style="font-size:12.5px; opacity:0.92;">
                Seluruh proses check-out dan serah terima kunci telah selesai divalidasi. Terima kasih telah menginap di Student Apartment Takumi!
              </div>
            </div>
          ` : `
            <div class="pin-box">
              <div style="font-size:13px; opacity:0.9;">PIN Smart Door Kamar ${activeRes.roomId}</div>
              <div class="pin-code">${isPinUnlocked ? activeRes.smartDoorPin : '------'}</div>
              <div style="font-size:12px; opacity:0.85;">
                ${isPinUnlocked
                  ? '<strong>Kamar Ready!</strong> Gunakan PIN ini untuk membuka pintu kamar.'
                  : activeRes.status === 'persiapan_ob'
                    ? 'Pembayaran tervalidasi Finance. PIN akan tampil otomatis setelah OB selesai menyiapkan kamar.'
                    : 'PIN akses diberikan setelah pembayaran divalidasi Finance &amp; kamar disiapkan OB.'}
              </div>
              <div style="font-size:11.5px; opacity:0.85; margin-top:6px; padding-top:6px; border-top:1px dashed rgba(255,255,255,0.28);">
                atau hubungi admin untuk mengambil kunci
              </div>
            </div>
          `}
        </div>

        <div style="margin-top:14px; border-top:1px solid var(--border-light); padding-top:12px;">
          <div style="font-size:12.5px; font-weight:700; color:var(--text); margin-bottom:4px;">📍 Timeline Proses Orderan Anda</div>
          ${renderProcessTimeline(activeRes, payments, obTasks)}
        </div>

        ${needsReplacementPay ? `
          <div class="qris-card" style="margin-top:14px; border-color:#f59e0b; background:#fffbeb;">
            <div class="qris-header" style="background:#fef3c7; border-bottom-color:#fcd34d;">
              <span class="badge badge-amber">💸 TAGIHAN BIAYA PERGANTIAN (CHECK-OUT)</span>
              <strong>${dormSettings?.qrisMerchantName || 'Student Apartment QRIS'}</strong>
            </div>
            <div class="qris-body">
              ${
                dormSettings?.qrisImageUrl
                  ? `<img src="${dormSettings.qrisImageUrl}" alt="QRIS Pembayaran Pergantian" style="width:156px; height:156px; object-fit:contain; background:#fff; padding:6px; border-radius:12px; border:1px solid var(--border);" />`
                  : buildQrisSvg(`${activeRes.id}-GANTI-${activeRes.extraCharges}`)
              }
              <div class="qris-details">
                <div style="font-size:12.5px; color:#92400e;">Hasil Pemeriksaan OB — Biaya Pergantian / Kerusakan</div>
                <div style="font-size:22px; font-weight:800; color:#92400e; margin:2px 0 6px;">${formatRupiah(activeRes.extraCharges)}</div>
                ${coObTask?.notes ? `<div style="font-size:12.5px; color:#78350f; margin-bottom:8px;">Catatan OB: <strong>${coObTask.notes}</strong></div>` : ''}
                ${replacementPayment?.status === 'menunggu_verifikasi' ? `
                  <div class="info-banner" style="margin:0;">
                    ⏳ <strong>Bukti Bayar Pergantian Sudah Terkirim!</strong><br/>
                    Menunggu validasi dari tim <strong>Finance</strong>. Setelah divalidasi, kunci dapat diserahterimakan &amp; check-out selesai.
                  </div>
                ` : `
                  ${replacementPayment?.status === 'ditolak' ? `
                    <div class="info-banner" style="background:#fef2f2; border-color:#fca5a5; color:#991b1b; margin-bottom:8px;">
                      Bukti pembayaran sebelumnya ditolak Finance. Silakan upload ulang bukti pembayaran pergantian.
                    </div>
                  ` : ''}
                  <div class="form-group" style="margin-bottom:8px;">
                    <label for="rep-proof-file" style="font-size:12px;">Upload Bukti Pembayaran Pergantian (Foto / Screenshot) *</label>
                    <input type="file" id="rep-proof-file" accept="image/*" />
                    <img id="rep-proof-preview" class="hidden" alt="Preview Bukti Pergantian" style="margin-top:6px; max-width:150px; max-height:100px; border-radius:8px; border:1px solid var(--border); object-fit:contain; background:#fff;" />
                  </div>
                  <button type="button" class="btn btn-green btn-sm" id="btn-pay-replacement" data-id="${activeRes.id}">
                    📤 Kirim Bukti Bayar Pergantian ke Finance
                  </button>
                `}
              </div>
            </div>
          </div>
        ` : ''}
      ` : '<p>Belum ada reservasi aktif. Silakan buat reservasi Harian atau Bulanan.</p>'}

      <div class="info-banner" style="margin-top: 16px;">
        ℹ️ <strong>Informasi Penting:</strong> Batas akhir booking &amp; check-in pukul <strong>12.00 WIB</strong>. Setelah pembayaran, kamar akan dibersihkan oleh tim OB antara pukul <strong>12.00 – 14.00 WIB</strong> sebelum ditempati (maksimal 2 orang per kamar).
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Daftar Reservasi Anda</h3>
      </div>
      <div class="table-wrap desktop-only-table">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Penghuni</th>
              <th>Kamar</th>
              <th>Tipe</th>
              <th>Periode</th>
              <th>Total</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${reservations.map((r) => `
              <tr>
                <td><strong>${r.id}</strong></td>
                <td>${r.residentName}</td>
                <td>${r.roomId} (${r.roomType.toUpperCase()})</td>
                <td>${r.rentalType}</td>
                <td>${r.checkInDate} → ${r.checkOutDate}</td>
                <td>${formatRupiah(r.totalPrice)}</td>
                <td>${renderBadge(r.status)}</td>
                <td><button class="btn btn-outline btn-sm select-res" data-id="${r.id}">Pilih</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="mobile-res-cards">
        ${reservations.length ? reservations.map((r) => `
          <div class="mobile-res-card">
            <div class="mobile-res-top">
              <strong>${r.id} • Kamar ${r.roomId} (${r.roomType.toUpperCase()})</strong>
              ${renderBadge(r.status)}
            </div>
            <div class="mobile-res-meta">
              <span>👤 ${r.residentName} (${r.rentalType})</span>
              <span>📅 ${r.checkInDate} → ${r.checkOutDate}</span>
            </div>
            <div class="mobile-res-foot">
              <strong>${formatRupiah(r.totalPrice)}</strong>
              <button class="btn btn-outline btn-sm select-res" data-id="${r.id}">Pilih</button>
            </div>
          </div>
        `).join('') : '<p style="color:var(--muted); font-size:13px; margin:0;">Belum ada reservasi.</p>'}
      </div>
    </div>
  `;

  content.querySelector('#go-harian')?.addEventListener('click', () => {
    state.tab = 'checkin-harian';
    renderCustomerView(rootContainer);
  });
  content.querySelector('#go-bulanan')?.addEventListener('click', () => {
    state.tab = 'checkin-bulanan';
    renderCustomerView(rootContainer);
  });
  content.querySelector('#btn-go-checkout')?.addEventListener('click', () => {
    state.tab = 'checkout';
    renderCustomerView(rootContainer);
  });
  content.querySelector('#rep-proof-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    const prev = content.querySelector('#rep-proof-preview');
    if (!file || !prev) return;
    try {
      const dataUrl = await compressProofToDataUrl(file);
      prev.src = dataUrl;
      prev.classList.remove('hidden');
      prev.dataset.proofUrl = dataUrl;
      prev.dataset.proofName = file.name || 'bukti-pergantian.jpg';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelector('#btn-pay-replacement')?.addEventListener('click', async (e) => {
    try {
      const fileInput = content.querySelector('#rep-proof-file');
      const prev = content.querySelector('#rep-proof-preview');
      let proofUrl = prev?.dataset?.proofUrl || '';
      let proofName = prev?.dataset?.proofName || '';
      if (!proofUrl && fileInput?.files?.[0]) {
        proofUrl = await compressProofToDataUrl(fileInput.files[0]);
        proofName = fileInput.files[0].name || 'bukti-pergantian.jpg';
      }
      if (!proofUrl) {
        showToast('Silakan upload bukti pembayaran pergantian terlebih dahulu.', 'error');
        return;
      }
      await api.submitPayment({
        reservationId: e.target.dataset.id,
        method: 'Biaya Pergantian / Kerusakan (QRIS)',
        paymentPurpose: 'biaya_pergantian',
        proofUrl,
        proofName,
      });
      showToast('Bukti bayar pergantian terkirim ke Finance untuk validasi!', 'success');
      renderCustomerView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelector('#btn-enter-pin')?.addEventListener('click', async () => {
    try {
      const res = await api.checkInWithPin(activeRes.id, activeRes.smartDoorPin);
      showToast(res.message, 'success');
      renderCustomerView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
  content.querySelectorAll('.select-res').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeReservationId = btn.dataset.id;
      renderCustomerView(rootContainer);
    });
  });
}

function buildQrisSvg(seedText) {
  const size = 21;
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  const rects = [];
  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        dark =
          lr === 0 ||
          lr === 6 ||
          lc === 0 ||
          lc === 6 ||
          (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        const v = (hash ^ (r * 73 + c * 137 + r * c * 19)) >>> 0;
        dark = v % 3 === 0 || v % 5 === 0;
      }
      if (dark) {
        rects.push(`<rect x="${c * 8}" y="${r * 8}" width="8" height="8" fill="#111827" />`);
      }
    }
  }
  return `<svg width="168" height="168" viewBox="0 0 ${size * 8} ${size * 8}" role="img" aria-label="QRIS Code" style="background:#fff; padding:10px; border-radius:12px; border:1px solid var(--border);">${rects.join('')}</svg>`;
}

function getDailyStayDays(checkInDate, checkOutDate) {
  const start = new Date(`${checkInDate}T00:00:00Z`);
  const end = new Date(`${checkOutDate}T00:00:00Z`);
  return Math.max(1, Math.round((end - start) / 86400000));
}

function getRoomPriceSummary(room, rentalType, pricing, occupants, checkInDate, checkOutDate, durationMonths) {
  if (!room || !pricing) return { total: 0, detailText: '' };
  if (rentalType === 'harian') {
    const rule = pricing.harian?.[room.type];
    if (!rule) return { total: 0, detailText: '' };
    const firstDay = room.customDailyPrice > 0 ? Number(room.customDailyPrice) : rule.firstDayRate;
    const nextDay = room.customDailyNextPrice > 0 ? Number(room.customDailyNextPrice) : rule.nextDayRatePerPerson;
    const days = getDailyStayDays(checkInDate, checkOutDate);
    const extraDays = Math.max(0, days - 1);
    const firstDayTotal = firstDay * occupants;
    const total = firstDayTotal + extraDays * nextDay * occupants;
    const detailText =
      extraDays > 0
        ? `${days} hari • ${occupants} orang (Hari 1: ${formatRupiah(firstDay)} × ${occupants} org + ${extraDays} hr × ${formatRupiah(nextDay)} × ${occupants} org)`
        : `${days} hari • ${occupants} orang (Hari 1: ${formatRupiah(firstDay)} × ${occupants} org)`;
    return { total, days, detailText };
  }
  const rule = pricing.bulanan?.[room.type];
  if (!rule) return { total: 0, detailText: '' };
  const months = Math.max(1, Number(durationMonths) || 1);
  let monthlyRate;
  if (room.customMonthlyPrice > 0) {
    monthlyRate = Number(room.customMonthlyPrice);
  } else if (room.type === 'kipas') {
    monthlyRate = rule.ratePerMonth;
  } else {
    monthlyRate = occupants === 1 ? rule.singleOccupantRate : rule.ratePerMonthPerPerson * occupants;
  }
  const total = monthlyRate * months;
  return {
    total,
    months,
    detailText: `${months} bulan • ${occupants} orang (${formatRupiah(monthlyRate)}/bulan)`,
  };
}

function estimateRoomPrice(room, rentalType, pricing, occupants, checkInDate, checkOutDate, durationMonths) {
  return getRoomPriceSummary(room, rentalType, pricing, occupants, checkInDate, checkOutDate, durationMonths).total;
}

function getRoomFacilities(room, dormSettings) {
  if (room.facilities && room.facilities.trim()) {
    return room.facilities.split(',').map((f) => f.trim()).filter(Boolean);
  }
  const fallback =
    room.type === 'ac'
      ? dormSettings?.facilitiesAc || 'AC, Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Dalam'
      : dormSettings?.facilitiesKipas || 'Kipas Angin, Kasur Single, Lemari, Meja Belajar, Wi-Fi';
  return fallback.split(',').map((f) => f.trim()).filter(Boolean);
}

function renderCheckinWizard(content, rentalType, rooms, reservations, pricing, dormSettings, rootContainer) {
  const isDaily = rentalType === 'harian';
  const matchesRentalMode = (r) => !r.rentalMode || r.rentalMode === 'campuran' || r.rentalMode === rentalType;
  const matchesGender = (r) => !state.gender || !r.gender || r.gender === 'campur' || r.gender === state.gender;
  const availableRooms = rooms.filter((r) => r.status === 'tersedia' && matchesRentalMode(r) && matchesGender(r));
  const pendingRes = reservations.find(
    (r) => r.rentalType === rentalType && ['menunggu_pembayaran', 'menunggu_verifikasi', 'siap_checkin'].includes(r.status)
  );

  // Validasi kamar terpilih masih tersedia
  if (state.selectedRoomId && !availableRooms.some((r) => r.id === state.selectedRoomId)) {
    state.selectedRoomId = null;
  }
  const selectedRoom = rooms.find((r) => r.id === state.selectedRoomId) || null;

  const steps = isDaily
    ? ['1. Pilih Tanggal & Kamar', '2. Isi Data Diri', '3. Pembayaran QRIS', '4. Verifikasi Admin', '5. Dapat PIN', '6. Masuk Kamar']
    : ['1. Pilih Kamar & Periode', '2. Isi Data Diri', '3. Pembayaran QRIS', '4. Verifikasi Admin', '5. Dapat PIN & Masuk'];

  let currentStepIdx = 0;
  if (pendingRes) {
    if (pendingRes.status === 'menunggu_pembayaran') currentStepIdx = 2;
    else if (pendingRes.status === 'menunggu_verifikasi') currentStepIdx = 3;
    else if (pendingRes.status === 'siap_checkin') currentStepIdx = 4;
  } else {
    currentStepIdx = state.dailyStep === 3 && selectedRoom ? 1 : 0;
  }

  // Kelompokkan kamar per lantai sesuai tipe sewa (harian/bulanan) dari setting admin & simulasi kamar
  const floorRentalTypes = Array.isArray(dormSettings?.floorRentalTypes) ? dormSettings.floorRentalTypes : [];
  const floorsMap = new Map();
  [...rooms]
    .filter((r) => {
      if (r.rentalMode === 'harian' || r.rentalMode === 'bulanan') {
        return r.rentalMode === rentalType;
      }
      const floorRt = floorRentalTypes[r.floor - 1];
      if (floorRt && floorRt !== 'campuran' && floorRt !== rentalType) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.floor - a.floor || a.number.localeCompare(b.number))
    .forEach((r) => {
      if (!floorsMap.has(r.floor)) floorsMap.set(r.floor, []);
      floorsMap.get(r.floor).push(r);
    });

  const selectedPriceSummary = selectedRoom
    ? getRoomPriceSummary(selectedRoom, rentalType, pricing, state.occupants, state.checkInDate, state.checkOutDate, state.durationMonths)
    : { total: 0, detailText: '' };
  const estimatedTotal = selectedPriceSummary.total;
  const stayDays = getDailyStayDays(state.checkInDate, state.checkOutDate);

  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${isDaily ? '📅 Alur Check-in Harian' : '🗓️ Alur Check-in Bulanan'}</h2>
          <p style="margin:2px 0 0; font-size:12.5px; color:var(--muted);">${dormSettings?.dormName || 'Student Apartment'}</p>
        </div>
        <span class="badge ${isDaily ? 'badge-blue' : 'badge-teal'}">${isDaily ? '14.00 – 12.00 WIB = 1 Hari' : 'Pembayaran Awal Bulanan'}</span>
      </div>

      <div class="stepper">
        ${steps.map((s, idx) => `
          <div class="step-pill ${idx < currentStepIdx ? 'done' : idx === currentStepIdx ? 'active' : ''}">${s}</div>
        `).join('')}
      </div>

      ${!pendingRes && currentStepIdx === 0 ? `
        <div style="background:#fdfaf6; border:1px solid #eadfd3; border-radius:14px; padding:14px 16px; margin-bottom:16px;">
          <h3 style="margin:0 0 8px; font-size:15px;">Langkah 1: Pilih Jenis Kelamin Penghuni</h3>
          <p style="margin:0 0 12px; font-size:12.5px; color:var(--muted);">Pilihan kamar akan menyesuaikan jenis kelamin yang Anda pilih dan kamar yang masih kosong.</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn ${state.gender === 'putra' ? 'btn-primary' : 'btn-outline'} btn-select-gender" data-gender="putra">
              👨 Laki-laki (Putra)
            </button>
            <button type="button" class="btn ${state.gender === 'putri' ? 'btn-primary' : 'btn-outline'} btn-select-gender" data-gender="putri">
              👩 Perempuan (Putri)
            </button>
          </div>
        </div>

        ${!state.gender ? `
          <div class="info-banner">Silakan pilih <strong>Jenis Kelamin</strong> terlebih dahulu di atas untuk melihat dan memilih kamar yang sesuai.</div>
        ` : `
        <h3 style="margin:0 0 10px; font-size:15.5px;">Pilih Tanggal &amp; Kamar (${state.gender === 'putra' ? 'Putra' : 'Putri'})</h3>

        <div class="form-grid" style="margin-bottom:16px;">
          <div class="form-group">
            <label>Tanggal Check-in (14.00 WIB)</label>
            <input type="date" id="wiz-checkin" value="${state.checkInDate}" required />
          </div>
          ${isDaily ? `
            <div class="form-group">
              <label>Tanggal Check-out (12.00 WIB)</label>
              <input type="date" id="wiz-checkout" value="${state.checkOutDate}" required />
            </div>
          ` : `
            <div class="form-group">
              <label>Periode Sewa (Bulan)</label>
              <input type="number" id="wiz-months" min="1" max="12" value="${state.durationMonths}" required />
            </div>
          `}
          <div class="form-group">
            <label>Jumlah Penghuni (Maks 2 Orang)</label>
            <select id="wiz-occupants">
              <option value="1" ${state.occupants === 1 ? 'selected' : ''}>1 Orang</option>
              <option value="2" ${state.occupants === 2 ? 'selected' : ''}>2 Orang</option>
            </select>
          </div>
        </div>

        <div class="seat-legend">
          <span><i class="seat-dot available"></i> Kosong (Klik untuk pilih)</span>
          <span><i class="seat-dot selected"></i> Dipilih</span>
          <span><i class="seat-dot occupied"></i> Terisi / Maintenance (Tidak bisa diklik)</span>
        </div>

        ${floorsMap.size === 0 ? `
          <div class="info-banner">Belum ada lantai atau kamar yang disetting untuk sewa <strong>${rentalType}</strong> oleh Admin.</div>
        ` : `
          <div class="cinema-screen">DENAH KAMAR ASRAMA • PILIH KAMAR KOSONG</div>
          <div class="sim-table-wrap">
          ${Array.from(floorsMap.entries()).map(([floor, floorRooms]) => `
            <div class="sim-floor-row">
              <div class="sim-floor-badge">
                <strong>Lantai ${floor}</strong>
                <span>${floorRooms.length} Kamar</span>
              </div>
              <div class="seat-grid" style="--floor-cols:${Math.max(1, floorRooms.length)};">
                ${floorRooms.map((r) => {
                  const isGenderAllowed = matchesGender(r);
                  const isAvailable = r.status === 'tersedia' && isGenderAllowed;
                  const isSelected = state.selectedRoomId === r.id;
                  const tileSummary = getRoomPriceSummary(r, rentalType, pricing, state.occupants, state.checkInDate, state.checkOutDate, state.durationMonths);
                  const facs = getRoomFacilities(r, dormSettings);
                  const statusLabel = !isGenderAllowed
                    ? `Khusus ${r.gender === 'putra' ? 'Putra' : 'Putri'}`
                    : isAvailable
                      ? (isSelected ? '✓ Terpilih' : 'Kosong')
                      : (r.status === 'terisi' ? '🔒 Terisi' : '🛠️ Maint.');
                  return `
                    <button
                      type="button"
                      class="seat-room ${isAvailable ? 'available' : 'occupied'} ${isSelected ? 'selected' : ''}"
                      data-room-id="${r.id}"
                      title="${r.number} (${r.type.toUpperCase()}) • ${facs.join(', ')}"
                      ${isAvailable ? '' : 'disabled aria-disabled="true"'}
                    >
                      <div class="seat-top">
                        <span class="seat-num">${r.number}</span>
                        <span class="sim-tile-type ${r.type}">${r.type.toUpperCase()}</span>
                      </div>
                      <div class="seat-price">${formatRupiah(tileSummary.total)}<small>${isDaily ? `/${stayDays}hr` : `/${state.durationMonths}bln`}</small></div>
                      <div class="seat-status">${statusLabel}</div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
          </div>
        `}

        ${selectedRoom ? `
          <div class="selected-room-summary">
            <div>
              <strong>Kamar Terpilih: ${selectedRoom.number} (${selectedRoom.type.toUpperCase()} • Lantai ${selectedRoom.floor})</strong>
              <div style="font-size:12.5px; color:var(--text); margin-top:4px; font-weight:600;">
                ${selectedPriceSummary.detailText}
              </div>
              <div style="font-size:12px; color:var(--muted); margin-top:2px;">
                Fasilitas: ${getRoomFacilities(selectedRoom, dormSettings).join(', ')}
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:12px; color:var(--muted);">Estimasi Total (${state.occupants} Orang)</div>
              <div style="font-size:20px; font-weight:800; color:var(--ig-blue);">${formatRupiah(estimatedTotal)}</div>
            </div>
          </div>
        ` : ''}

        <div style="margin-top:16px; display:flex; justify-content:flex-end;">
          <button type="button" id="btn-next-step3" class="btn btn-primary" ${selectedRoom ? '' : 'disabled'}>
            Lanjut ke Langkah 2: Isi Data Diri →
          </button>
        </div>
        `}
      ` : ''}

      ${!pendingRes && currentStepIdx === 1 && selectedRoom ? `
        <div class="selected-room-summary" style="margin-bottom:16px;">
          <div>
            <strong>Kamar ${selectedRoom.number} (${selectedRoom.type.toUpperCase()} • Lantai ${selectedRoom.floor})</strong>
            <div style="font-size:12.5px; color:var(--muted); margin-top:2px;">
              ${isDaily ? `${state.checkInDate} → ${state.checkOutDate}` : `Mulai ${state.checkInDate} (${state.durationMonths} bulan)`} • ${state.occupants} Orang
            </div>
            <div style="font-size:12px; color:var(--muted); margin-top:2px;">Fasilitas: ${getRoomFacilities(selectedRoom, dormSettings).join(', ')}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px; color:var(--muted);">Total Tagihan</div>
            <div style="font-size:18px; font-weight:800; color:var(--ig-blue);">${formatRupiah(estimatedTotal)}</div>
          </div>
        </div>

        <h3 style="margin:0 0 12px; font-size:15.5px;">Langkah 2: Isi Data Diri Penghuni (${state.occupants} Orang)</h3>
        <form id="form-reservation">
          <div style="font-size:13px; font-weight:700; margin-bottom:8px; color:var(--text);">👤 Data Penghuni 1 (Utama)</div>
          <div class="form-grid">
            <div class="form-group">
              <label>Nama Lengkap</label>
              <input type="text" name="residentName" placeholder="Contoh: Rina Putri" required />
            </div>
            <div class="form-group">
              <label>No. HP / WhatsApp</label>
              <input type="text" name="phone" placeholder="0812xxxxxxxx" required />
            </div>
            <div class="form-group">
              <label>No KTM/NIP</label>
              <input type="text" name="identityNumber" placeholder="Nomor KTM / NIP" required />
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="email" name="email" value="${state.currentUser?.email || ''}" placeholder="nama@student.ac.id" />
            </div>
            <div class="form-group">
              <label>Status / Kategori Penghuni</label>
              <select name="occupantCategory" required>
                <option value="Mahasiswa">Mahasiswa</option>
                <option value="Pemagang">Pemagang</option>
                <option value="Karyawan">Karyawan</option>
                <option value="Dosen">Dosen</option>
                <option value="Staff Minori Group">Staff Minori Group</option>
              </select>
            </div>
          </div>

          ${state.occupants === 2 ? `
            <hr style="margin:18px 0; border:none; border-top:1px solid var(--border-light);" />
            <div style="font-size:13px; font-weight:700; margin-bottom:8px; color:var(--text);">👥 Data Penghuni 2</div>
            <div class="form-grid">
              <div class="form-group">
                <label>Nama Lengkap (Penghuni 2)</label>
                <input type="text" name="companionName" placeholder="Nama lengkap penghuni ke-2" required />
              </div>
              <div class="form-group">
                <label>No. HP / WhatsApp (Penghuni 2)</label>
                <input type="text" name="companionPhone" placeholder="0812xxxxxxxx" required />
              </div>
              <div class="form-group">
                <label>No KTM/NIP (Penghuni 2)</label>
                <input type="text" name="companionIdentityNumber" placeholder="Nomor KTM / NIP" required />
              </div>
              <div class="form-group">
                <label>Email (Penghuni 2)</label>
                <input type="email" name="companionEmail" placeholder="nama2@student.ac.id" />
              </div>
              <div class="form-group">
                <label>Status / Kategori (Penghuni 2)</label>
                <select name="companionCategory" required>
                  <option value="Mahasiswa">Mahasiswa</option>
                  <option value="Pemagang">Pemagang</option>
                  <option value="Karyawan">Karyawan</option>
                  <option value="Dosen">Dosen</option>
                  <option value="Staff Minori Group">Staff Minori Group</option>
                </select>
              </div>
            </div>
          ` : ''}

          <div style="margin-top:16px; display:flex; gap:10px; justify-content:space-between; flex-wrap:wrap;">
            <button type="button" id="btn-back-step2" class="btn btn-outline">← Ganti Tanggal / Kamar</button>
            <button type="submit" class="btn ${isDaily ? 'btn-primary' : 'btn-teal'}">
              Buat Reservasi &amp; Bayar QRIS →
            </button>
          </div>
        </form>
      ` : ''}

      ${pendingRes ? `
        <div style="margin-top:6px;">
          <h3 style="margin:0 0 8px; font-size:16px;">Reservasi ${pendingRes.id} • Kamar ${pendingRes.roomId}</h3>
          <p style="margin:0 0 14px;">Total Tagihan: <strong>${formatRupiah(pendingRes.totalPrice)}</strong> • Status: ${renderBadge(pendingRes.status)}</p>

          ${pendingRes.status === 'menunggu_pembayaran' ? `
            <div class="qris-card">
              <div class="qris-header">
                <span class="badge badge-blue">QRIS PEMBAYARAN RESMI</span>
                <strong>${dormSettings?.qrisMerchantName || 'Student Apartment QRIS'}</strong>
              </div>
              <div class="qris-body">
                ${
                  dormSettings?.qrisImageUrl
                    ? `<img src="${dormSettings.qrisImageUrl}" alt="QRIS Pembayaran" style="width:176px; height:176px; object-fit:contain; background:#fff; padding:8px; border-radius:12px; border:1px solid var(--border);" />`
                    : buildQrisSvg(`${pendingRes.id}-${pendingRes.totalPrice}`)
                }
                <div class="qris-details">
                  <div style="font-size:12.5px; color:var(--muted);">Nominal Pembayaran</div>
                  <div style="font-size:24px; font-weight:800; color:var(--text); margin:2px 0 8px;">${formatRupiah(pendingRes.totalPrice)}</div>
                  <div style="font-size:12.5px; color:var(--muted);">ID Reservasi: <strong>${pendingRes.id}</strong></div>
                  <div style="font-size:12.5px; color:var(--muted); margin-bottom:10px;">Kamar: <strong>${pendingRes.roomId}</strong> (${pendingRes.rentalType})</div>
                  <div class="form-group" style="margin-bottom:10px;">
                    <label for="cust-proof-file" style="font-size:12.5px;">Upload Bukti Pembayaran (Screenshot / Foto Transfer QRIS) *</label>
                    <input type="file" id="cust-proof-file" accept="image/*" required />
                    <img id="cust-proof-preview" class="hidden" alt="Preview Bukti Bayar" style="margin-top:6px; max-width:160px; max-height:110px; border-radius:8px; border:1px solid var(--border); object-fit:contain;" />
                  </div>
                  <button class="btn btn-primary" id="btn-pay-now" data-id="${pendingRes.id}">📤 Kirim Bukti Pembayaran ke Finance</button>
                </div>
              </div>
            </div>
          ` : ''}

          ${pendingRes.status === 'menunggu_verifikasi' ? `
            <div class="info-banner">
              <strong>Menunggu Validasi Finance</strong><br/>
              Bukti pembayaran QRIS sebesar <strong>${formatRupiah(pendingRes.totalPrice)}</strong> sudah terkirim ke tim <strong>Finance</strong> untuk dicek dan divalidasi. Setelah tervalidasi, tugas persiapan kamar akan otomatis diteruskan ke tim OB.
            </div>
          ` : ''}

          ${pendingRes.status === 'persiapan_ob' ? `
            <div class="info-banner">
              <strong>Pembayaran Tervalidasi Finance — Persiapan Kamar oleh OB</strong><br/>
              Pembayaran Anda sudah valid! Tim OB sedang membersihkan dan menyiapkan Kamar ${pendingRes.roomId}. PIN Smart Door akan muncul setelah OB selesai (status menjadi <strong>Kamar Ready</strong>).
            </div>
          ` : ''}

          ${pendingRes.status === 'siap_checkin' ? `
            <div class="pin-box" style="margin-bottom:14px;">
              <div><strong>Kamar Ready!</strong> PIN Smart Door Anda Sudah Aktif</div>
              <div class="pin-code">${pendingRes.smartDoorPin}</div>
              <div>Gunakan PIN ini untuk masuk ke Kamar ${pendingRes.roomId}</div>
              <div style="font-size:11.5px; opacity:0.85; margin-top:6px;">atau hubungi admin untuk mengambil kunci</div>
            </div>
            <button class="btn btn-primary" id="btn-checkin-pin" data-id="${pendingRes.id}" data-pin="${pendingRes.smartDoorPin}">
              🔑 Masuk Kamar dengan PIN (${pendingRes.smartDoorPin})
            </button>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;

  content.querySelectorAll('.btn-select-gender').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gender = btn.dataset.gender;
      state.selectedRoomId = null;
      renderCustomerView(rootContainer);
    });
  });

  content.querySelector('#btn-scan-qr')?.addEventListener('click', async () => {
    const res = await api.scanQr();
    state.qrToken = res.qrToken;
    state.dailyStep = 2;
    showToast(res.message, 'success');
    renderCustomerView(rootContainer);
  });

  content.querySelector('#wiz-checkin')?.addEventListener('change', (e) => {
    state.checkInDate = e.target.value;
    renderCustomerView(rootContainer);
  });

  content.querySelector('#wiz-checkout')?.addEventListener('change', (e) => {
    state.checkOutDate = e.target.value;
    renderCustomerView(rootContainer);
  });

  content.querySelector('#wiz-months')?.addEventListener('change', (e) => {
    state.durationMonths = Math.max(1, Number(e.target.value) || 1);
    renderCustomerView(rootContainer);
  });

  content.querySelector('#wiz-occupants')?.addEventListener('change', (e) => {
    state.occupants = Number(e.target.value) || 1;
    renderCustomerView(rootContainer);
  });

  content.querySelectorAll('.seat-room.available').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedRoomId = btn.dataset.roomId;
      renderCustomerView(rootContainer);
    });
  });

  content.querySelector('#btn-next-step3')?.addEventListener('click', () => {
    if (!state.selectedRoomId) return;
    state.dailyStep = 3;
    renderCustomerView(rootContainer);
  });

  content.querySelector('#btn-back-step2')?.addEventListener('click', () => {
    state.dailyStep = 2;
    renderCustomerView(rootContainer);
  });

  content.querySelector('#form-reservation')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const raw = Object.fromEntries(fd.entries());
    const additionalOccupants = Number(state.occupants) === 2
      ? [{
          name: raw.companionName || '',
          phone: raw.companionPhone || '',
          identityNumber: raw.companionIdentityNumber || '',
          email: raw.companionEmail || '',
          occupantCategory: raw.companionCategory || 'Mahasiswa',
        }]
      : [];

    const payload = {
      residentName: raw.residentName,
      phone: raw.phone,
      identityNumber: raw.identityNumber,
      email: raw.email || state.currentUser?.email || '',
      userId: state.currentUser?.id || null,
      userEmail: state.currentUser?.email || '',
      occupantCategory: raw.occupantCategory || 'Mahasiswa',
      gender: state.gender || 'putra',
      additionalOccupants,
      qrToken: state.qrToken,
      rentalType,
      roomId: state.selectedRoomId,
      occupants: Number(state.occupants),
      checkInDate: state.checkInDate,
      ...(isDaily ? { checkOutDate: state.checkOutDate } : { durationMonths: Number(state.durationMonths) }),
    };

    try {
      const { reservation } = await api.createReservation(payload);
      state.activeReservationId = reservation.id;
      state.dailyStep = 2;
      showToast(`Reservasi ${reservation.id} berhasil dibuat! Silakan scan & bayar QRIS.`, 'success');
      renderCustomerView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelector('#cust-proof-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    const prev = content.querySelector('#cust-proof-preview');
    if (!file || !prev) return;
    try {
      const dataUrl = await compressProofToDataUrl(file);
      prev.src = dataUrl;
      prev.classList.remove('hidden');
      prev.dataset.proofUrl = dataUrl;
      prev.dataset.proofName = file.name || 'bukti-bayar.jpg';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelector('#btn-pay-now')?.addEventListener('click', async (e) => {
    try {
      const fileInput = content.querySelector('#cust-proof-file');
      const prev = content.querySelector('#cust-proof-preview');
      let proofUrl = prev?.dataset?.proofUrl || '';
      let proofName = prev?.dataset?.proofName || '';
      if (!proofUrl && fileInput?.files?.[0]) {
        proofUrl = await compressProofToDataUrl(fileInput.files[0]);
        proofName = fileInput.files[0].name || 'bukti-bayar.jpg';
      }
      if (!proofUrl) {
        showToast('Silakan upload gambar bukti pembayaran terlebih dahulu.', 'error');
        return;
      }
      await api.submitPayment({
        reservationId: e.target.dataset.id,
        method: 'QRIS',
        proofUrl,
        proofName,
      });
      showToast('Bukti pembayaran terkirim ke Finance untuk validasi!', 'success');
      renderCustomerView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelector('#btn-checkin-pin')?.addEventListener('click', async (e) => {
    try {
      const { id, pin } = e.target.dataset;
      const res = await api.checkInWithPin(id, pin);
      showToast(res.message, 'success');
      state.tab = 'dashboard';
      state.qrToken = null;
      state.selectedRoomId = null;
      renderCustomerView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function renderCheckoutTab(content, reservations, rootContainer) {
  const dailyActive = reservations.filter((r) => r.rentalType === 'harian' && ['checked_in', 'siap_checkin'].includes(r.status));
  const monthlyActive = reservations.filter((r) => r.rentalType === 'bulanan' && r.status === 'checked_in');

  content.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">🚪 Check-out Harian</h3>
          <span class="badge badge-blue">4 Langkah</span>
        </div>
        <p style="font-size:13px; color:var(--muted);">
          1. Terima pengingat check-out → 2. Ajukan check-out → 3. Pemeriksaan oleh OB → 4. Kamar siap untuk tamu berikutnya.
        </p>
        ${dailyActive.length ? dailyActive.map((r) => {
          const guest2 = Array.isArray(r.additionalOccupants) ? r.additionalOccupants[0] : null;
          return `
          <div style="border:1px solid var(--border); border-radius:10px; padding:12px; margin-bottom:10px;">
            <div><strong>${r.residentName}</strong>${guest2 ? ` &amp; <strong>${guest2.name}</strong>` : ''} — Kamar ${r.roomId} (${r.occupants} org)</div>
            <div style="font-size:13px; color:var(--muted); margin:4px 0 10px;">
              Check-out: ${r.checkOutDate} (${r.checkOutTime}) • Pengingat: ${r.checkoutReminderSent ? '✅ Terkirim' : 'Belum'}
            </div>
            ${Number(r.occupants) === 2 && guest2 ? `
              <div class="form-group" style="margin-bottom:10px;">
                <label style="font-size:12px;">Pilih Tamu yang Check-out</label>
                <select class="daily-co-scope" data-id="${r.id}">
                  <option value="all">Seluruh Tamu (${r.residentName} &amp; ${guest2.name})</option>
                  <option value="guest_1">1 Tamu Saja: ${r.residentName}</option>
                  <option value="guest_2">1 Tamu Saja: ${guest2.name}</option>
                </select>
              </div>
            ` : `<input type="hidden" class="daily-co-scope" data-id="${r.id}" value="all" />`}
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn btn-outline btn-sm btn-reminder" data-id="${r.id}">🔔 Kirim Pengingat</button>
              <button class="btn btn-primary btn-sm btn-daily-co" data-id="${r.id}">Ajukan Check-out Harian</button>
            </div>
          </div>
        `;
        }).join('') : '<p style="color:var(--muted);">Tidak ada penghuni harian yang sedang aktif.</p>'}
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">🗓️ Check-out Bulanan</h3>
          <span class="badge badge-teal">Notice 14–30 Hari</span>
        </div>
        <p style="font-size:13px; color:var(--muted);">
          1. Ajukan pemberitahuan keluar (14–30 hari sebelumnya) → 2. Pemeriksaan &amp; pengembalian kunci OB → 3. Tagihan → 4. Selesai.
        </p>
        ${monthlyActive.length ? monthlyActive.map((r) => {
          const guest2 = Array.isArray(r.additionalOccupants) ? r.additionalOccupants[0] : null;
          return `
          <form class="form-monthly-co" data-id="${r.id}" style="border:1px solid var(--border); border-radius:10px; padding:12px; margin-bottom:10px;">
            <div style="margin-bottom:8px;"><strong>${r.residentName}</strong>${guest2 ? ` &amp; <strong>${guest2.name}</strong>` : ''} — Kamar ${r.roomId} (${r.occupants} org)</div>
            ${Number(r.occupants) === 2 && guest2 ? `
              <div class="form-group" style="margin-bottom:10px;">
                <label>Pilih Tamu yang Check-out</label>
                <select name="checkoutScope">
                  <option value="all">Seluruh Tamu (${r.residentName} &amp; ${guest2.name})</option>
                  <option value="guest_1">1 Tamu Saja: ${r.residentName}</option>
                  <option value="guest_2">1 Tamu Saja: ${guest2.name}</option>
                </select>
              </div>
            ` : `<input type="hidden" name="checkoutScope" value="all" />`}
            <div class="form-grid">
              <div class="form-group">
                <label>Tanggal Pemberitahuan</label>
                <input type="date" name="noticeDate" value="2026-11-10" required />
              </div>
              <div class="form-group">
                <label>Rencana Tanggal Keluar</label>
                <input type="date" name="plannedCheckoutDate" value="2026-11-30" required />
              </div>
            </div>
            <button type="submit" class="btn btn-teal btn-sm" style="margin-top:10px;">Ajukan Pemberitahuan Keluar</button>
          </form>
        `;
        }).join('') : '<p style="color:var(--muted);">Tidak ada penghuni bulanan yang sedang check-in.</p>'}
      </div>
    </div>
  `;

  content.querySelectorAll('.btn-reminder').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await api.sendCheckoutReminder(btn.dataset.id);
      showToast('Pengingat check-out dikirim ke penghuni.', 'success');
      renderCustomerView(rootContainer);
    });
  });

  content.querySelectorAll('.btn-daily-co').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const scopeEl = content.querySelector(`.daily-co-scope[data-id="${btn.dataset.id}"]`);
        const checkoutScope = scopeEl?.value || 'all';
        await api.requestDailyCheckout(btn.dataset.id, { checkoutScope });
        showToast('Check-out harian diajukan! Tugas pengembalian kunci dikirim ke tim OB.', 'success');
        renderCustomerView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  content.querySelectorAll('.form-monthly-co').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        const res = await api.requestMonthlyCheckout(form.dataset.id, Object.fromEntries(fd.entries()));
        showToast(`Pemberitahuan keluar (${res.noticeDays} hari) diterima! Kamar masuk antrean pemeriksaan OB.`, 'success');
        renderCustomerView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderPricingTab(content, pricing) {
  content.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <h3 class="card-title">💰 Harga Sewa Harian</h3>
        <ul>
          <li><strong>Kipas:</strong> Hari Pertama ${formatRupiah(pricing.harian.kipas.firstDayRate)} • Hari ke-2 dst ${formatRupiah(pricing.harian.kipas.nextDayRatePerPerson)}/orang (Maks 2 Orang)</li>
          <li><strong>AC:</strong> Hari Pertama ${formatRupiah(pricing.harian.ac.firstDayRate)} • Hari ke-2 dst ${formatRupiah(pricing.harian.ac.nextDayRatePerPerson)}/orang (Maks 2 Orang)</li>
        </ul>
      </div>
      <div class="card">
        <h3 class="card-title">🗓️ Harga Sewa Bulanan</h3>
        <ul>
          <li><strong>Kipas:</strong> ${formatRupiah(pricing.bulanan.kipas.ratePerMonth)} / bulan (Maks 2 Orang)</li>
          <li><strong>AC:</strong> ${formatRupiah(pricing.bulanan.ac.ratePerMonthPerPerson)} / bulan per orang (Jika 1 Orang: ${formatRupiah(pricing.bulanan.ac.singleOccupantRate)})</li>
        </ul>
      </div>
    </div>
    <div class="card">
      <h3 class="card-title">✅ Ketentuan Penting</h3>
      <ul>
        <li>Check-in: 14.00 – 12.00 (besoknya) = 1 hari</li>
        <li>PIN akses diberikan setelah pembayaran terverifikasi</li>
        <li>Maksimal 2 orang per kamar</li>
        <li>Pembatalan sesuai kebijakan pengelola</li>
      </ul>
    </div>
  `;
}
