import { api } from '../api.js';
import { formatRupiah, initMobileSidebarDrawer, renderBadge, renderProcessTimeline, showToast } from '../utils.js';

const state = {
  tab: 'dashboard', // dashboard | payments | checkout-billing | rooms | expenses
  previewProof: null,
};

export async function renderAdminView(container, user = null, profile = null) {
  const [dashboard, { payments }, { reservations }, { rooms }, { residents }, { expenses }, { tasks: obTasks }, sbStatus] = await Promise.all([
    api.getAdminDashboard(),
    api.getPayments(),
    api.getReservations(),
    api.getRooms(),
    api.getResidents(),
    api.getExpenses().catch(() => ({ expenses: [] })),
    api.getObTasks().catch(() => ({ tasks: [] })),
    api.getSupabaseStatus().catch(() => ({ connected: false, tablesReady: false })),
  ]);

  const sbBadge = sbStatus.connected
    ? '<span class="badge badge-green">Supabase Terhubung</span>'
    : '<span class="badge badge-yellow" title="' + (sbStatus.error || 'Menunggu schema SQL') + '">Supabase: Mode Lokal</span>';

  container.innerHTML = `
    <div class="portal-layout">
      <aside class="sidebar">
        <div class="sidebar-header">SA ADMIN PANEL</div>
        <div style="padding:0 12px 10px;">${sbBadge}</div>
        <button class="nav-item ${state.tab === 'dashboard' ? 'active' : ''}" data-tab="dashboard">📊 Dashboard</button>
        <button class="nav-item ${state.tab === 'payments' ? 'active' : ''}" data-tab="payments">💳 Verifikasi Pembayaran ${dashboard.kpis.pendingPayments ? `(${dashboard.kpis.pendingPayments})` : ''}</button>
        <button class="nav-item ${state.tab === 'checkout-billing' ? 'active' : ''}" data-tab="checkout-billing">🧾 Tagihan Check-out</button>
        <button class="nav-item ${state.tab === 'rooms' ? 'active' : ''}" data-tab="rooms">🏢 Kamar &amp; Penghuni</button>
        <button class="nav-item ${state.tab === 'expenses' ? 'active' : ''}" data-tab="expenses">💸 Pengeluaran</button>
      </aside>

      <section class="content-area" id="admin-content"></section>
    </div>
  `;

  initMobileSidebarDrawer(container, 'SA ADMIN PANEL');

  container.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      renderAdminView(container);
    });
  });

  const content = container.querySelector('#admin-content');

  if (state.tab === 'dashboard') {
    renderAdminDashboard(content, dashboard, rooms, residents, reservations, payments, obTasks);
  } else if (state.tab === 'payments') {
    renderPaymentsTab(content, payments, container, user, profile);
  } else if (state.tab === 'checkout-billing') {
    renderBillingTab(content, reservations, container);
  } else if (state.tab === 'expenses') {
    renderExpensesTab(content, expenses, container);
  } else {
    renderRoomsAndResidents(content, rooms, residents, container);
  }
}

function renderFinanceChartSvg(monthlySeries = []) {
  const maxVal = Math.max(
    1,
    ...monthlySeries.flatMap((m) => [Number(m.income) || 0, Number(m.expense) || 0]),
  );
  const barGroupWidth = 76;
  const chartHeight = 140;
  const svgWidth = Math.max(260, monthlySeries.length * barGroupWidth + 24);

  const bars = monthlySeries
    .map((m, idx) => {
      const x = 16 + idx * barGroupWidth;
      const incH = Math.round(((Number(m.income) || 0) / maxVal) * (chartHeight - 28));
      const expH = Math.round(((Number(m.expense) || 0) / maxVal) * (chartHeight - 28));
      const incY = chartHeight - 20 - incH;
      const expY = chartHeight - 20 - expH;
      return `
        <g>
          <rect x="${x}" y="${incY}" width="22" height="${Math.max(2, incH)}" rx="4" fill="#16a34a">
            <title>Pendapatan ${m.month}: ${formatRupiah(m.income)}</title>
          </rect>
          <rect x="${x + 26}" y="${expY}" width="22" height="${Math.max(2, expH)}" rx="4" fill="#ed4956">
            <title>Pengeluaran ${m.month}: ${formatRupiah(m.expense)}</title>
          </rect>
          <text x="${x + 24}" y="${chartHeight - 4}" text-anchor="middle" font-size="10.5" fill="#737373">${m.month}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div style="overflow-x:auto;">
      <svg width="100%" height="${chartHeight}" viewBox="0 0 ${svgWidth} ${chartHeight}" role="img" aria-label="Grafik Pendapatan dan Pengeluaran">
        <line x1="8" y1="${chartHeight - 20}" x2="${svgWidth - 8}" y2="${chartHeight - 20}" stroke="#e2e8f0" stroke-width="1" />
        ${bars}
      </svg>
    </div>
  `;
}

function renderAdminDashboard(content, dashboard, rooms = [], residents = [], reservations = [], payments = [], obTasks = []) {
  const { kpis, roomStatusSummary, financeSummary } = dashboard;
  const total = Math.max(roomStatusSummary.total, 1);
  const availPct = (roomStatusSummary.tersedia / total) * 100;
  const occPct = (roomStatusSummary.terisi / total) * 100;
  const maintPct = (roomStatusSummary.maintenance / total) * 100;

  // Gabungkan semua kamar & kelompokkan per lantai (Lantai 1 paling bawah, Lantai 2 di atasnya, dst.)
  const floorsMap = new Map();
  [...rooms]
    .sort((a, b) => b.floor - a.floor || a.number.localeCompare(b.number))
    .forEach((r) => {
      if (!floorsMap.has(r.floor)) floorsMap.set(r.floor, []);
      floorsMap.get(r.floor).push(r);
    });

  const occupiedCount = rooms.filter((r) => r.status === 'terisi').length;
  const emptyCount = rooms.filter((r) => r.status === 'tersedia').length;
  const fin = financeSummary || { totalIncome: 0, totalExpense: 0, netBalance: 0, monthlySeries: [] };

  content.innerHTML = `
    <div class="grid-4">
      <div class="kpi-card">
        <div class="kpi-label">Penghuni Aktif</div>
        <div class="kpi-value">${kpis.activeResidents}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Check-in Aktif</div>
        <div class="kpi-value">${kpis.todayCheckIns}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Proses Check-out</div>
        <div class="kpi-value">${kpis.todayCheckOuts}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Perlu Pemeriksaan OB</div>
        <div class="kpi-value">${kpis.needsInspection}</div>
      </div>
    </div>

    <!-- Denah Keseluruhan Kamar (Lantai 1 di bawah, Lantai 2+ di atas) -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">🏢 Denah Keseluruhan Kamar (Ada Penghuni &amp; Kosong)</h3>
          <p style="margin:2px 0 0; font-size:12.5px; color:var(--muted);">Gabungan seluruh lantai (Harian &amp; Bulanan) — Lantai 1 di bagian bawah</p>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <span class="badge badge-blue">Ada Penghuni: ${occupiedCount}</span>
          <span class="badge badge-green">Kosong: ${emptyCount}</span>
        </div>
      </div>
      ${
        floorsMap.size
          ? `
            <div class="sim-table-wrap">
              ${Array.from(floorsMap.entries()).map(([floor, floorRooms]) => `
                <div class="sim-floor-row">
                  <div class="sim-floor-badge">
                    <strong>Lantai ${floor}</strong>
                    <span>${floorRooms.length} Kamar</span>
                  </div>
                  <div class="seat-grid" style="--floor-cols:${Math.max(1, floorRooms.length)};">
                    ${floorRooms.map((r) => {
                      const resident = residents.find(
                        (res) => res.id === r.currentResidentId || (res.roomId === r.id && res.isActive),
                      );
                      const isOccupied = r.status === 'terisi';
                      const isMaint = r.status === 'maintenance';
                      const rmLabel = r.rentalMode === 'harian' ? 'Harian' : r.rentalMode === 'bulanan' ? 'Bulanan' : 'H/B';
                      return `
                        <div class="seat-room ${isOccupied ? 'selected' : isMaint ? 'occupied' : 'available'}" style="cursor:default;">
                          <div class="seat-top">
                            <span class="seat-num">${r.number}</span>
                            <span class="sim-tile-type ${r.type}">${r.type.toUpperCase()}</span>
                          </div>
                          <div style="font-size:11px; font-weight:700; color:${isOccupied ? 'var(--ig-blue)' : isMaint ? 'var(--amber)' : 'var(--green)'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                            ${isOccupied ? `👤 ${resident ? resident.name : 'Terisi'}` : isMaint ? '🛠️ Maint.' : '✓ Kosong'}
                          </div>
                          <div style="font-size:10px; color:var(--muted);">${rmLabel}</div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `).join('')}
            </div>
          `
          : '<p style="color:var(--muted); font-size:13.5px;">Belum ada kamar terdaftar. Atur kamar di ikon ⚙️ Pengaturan.</p>'
      }
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">📈 Grafik Pendapatan &amp; Pengeluaran</h3>
        </div>
        <div class="grid-3" style="margin-bottom:14px;">
          <div style="background:#f0fdf4; border:1px solid #bbf7d0; padding:10px 12px; border-radius:10px;">
            <div style="font-size:11px; color:var(--green); font-weight:700;">PENDAPATAN</div>
            <div style="font-size:15px; font-weight:800; color:var(--text);">${formatRupiah(fin.totalIncome)}</div>
          </div>
          <div style="background:#fef2f2; border:1px solid #fecaca; padding:10px 12px; border-radius:10px;">
            <div style="font-size:11px; color:var(--red); font-weight:700;">PENGELUARAN</div>
            <div style="font-size:15px; font-weight:800; color:var(--text);">${formatRupiah(fin.totalExpense)}</div>
          </div>
          <div style="background:#f0f9ff; border:1px solid #bae6fd; padding:10px 12px; border-radius:10px;">
            <div style="font-size:11px; color:var(--ig-blue); font-weight:700;">SALDO BERSIH</div>
            <div style="font-size:15px; font-weight:800; color:var(--text);">${formatRupiah(fin.netBalance)}</div>
          </div>
        </div>
        ${renderFinanceChartSvg(fin.monthlySeries)}
        <div style="display:flex; gap:16px; font-size:12px; color:var(--muted); margin-top:6px;">
          <span><span class="legend-dot" style="background:#16a34a;"></span>Pendapatan Penghuni</span>
          <span><span class="legend-dot" style="background:#ed4956;"></span>Pengeluaran Admin</span>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Status Kamar</h3>
        </div>
        <div class="donut-wrap">
          <svg width="130" height="130" viewBox="0 0 42 42" aria-label="Status Kamar">
            <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#16a34a" stroke-width="6"
              stroke-dasharray="${availPct} ${100 - availPct}" stroke-dashoffset="25"></circle>
            <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#1d5bb0" stroke-width="6"
              stroke-dasharray="${occPct} ${100 - occPct}" stroke-dashoffset="${25 - availPct}"></circle>
            <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#d97706" stroke-width="6"
              stroke-dasharray="${maintPct} ${100 - maintPct}" stroke-dashoffset="${25 - availPct - occPct}"></circle>
          </svg>
          <ul class="legend-list">
            <li><span class="legend-dot" style="background:#16a34a;"></span>Tersedia: <strong>${roomStatusSummary.tersedia}</strong></li>
            <li><span class="legend-dot" style="background:#1d5bb0;"></span>Terisi: <strong>${roomStatusSummary.terisi}</strong></li>
            <li><span class="legend-dot" style="background:#d97706;"></span>Maintenance: <strong>${roomStatusSummary.maintenance}</strong></li>
          </ul>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">📊 Monitoring Timeline Proses Semua Kamar</h3>
          <p style="margin:4px 0 0; font-size:12.5px; color:var(--muted);">
            Icon hitam putih = proses belum berjalan; icon berwarna = proses sedang/sudah berjalan.
          </p>
        </div>
      </div>
      ${reservations.length ? reservations.slice(0, 10).map((r) => {
        return `
          <div style="border:1px solid var(--border-light); border-radius:10px; padding:10px 12px; margin-bottom:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
              <div><strong>Kamar ${r.roomId}</strong> • ${r.residentName} (${r.occupants} org • ${r.rentalType})</div>
              <div>${renderBadge(r.status)}</div>
            </div>
            ${renderProcessTimeline(r, payments, obTasks)}
          </div>
        `;
      }).join('') : '<p style="color:var(--muted); margin:0;">Belum ada reservasi aktif untuk dimonitor.</p>'}
    </div>
  `;
}

function renderPaymentsTab(content, payments, rootContainer, user = null, profile = null) {
  const effectiveRole =
    String(user?.email || '').trim().toLowerCase() === 'jaleputra69@gmail.com'
      ? 'super_admin'
      : (profile?.role || 'admin');
  const canVerifyPayment = effectiveRole === 'super_admin' || effectiveRole === 'finance';

  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Verifikasi Pembayaran &amp; Bukti Bayar</h3>
          ${!canVerifyPayment ? '<p style="margin:4px 0 0; font-size:12.5px; color:var(--muted);">Validasi pembayaran hanya dapat dilakukan oleh <strong>Finance</strong> atau <strong>Super Admin</strong>.</p>' : ''}
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID Pembayaran</th>
              <th>Penghuni</th>
              <th>Kamar</th>
              <th>Nominal</th>
              <th>Bukti Bayar</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${payments.map((p) => `
              <tr>
                <td><strong>${p.id}</strong></td>
                <td>${p.residentName}</td>
                <td>${p.roomId}</td>
                <td>${formatRupiah(p.amount)}</td>
                <td>
                  ${p.proofUrl
                    ? `<button type="button" class="btn btn-outline btn-sm btn-adm-view-proof" data-url="${p.proofUrl}">🖼️ Lihat Bukti</button>`
                    : '<span style="color:var(--muted); font-size:12px;">-</span>'}
                </td>
                <td>${renderBadge(p.status)}</td>
                <td>
                  ${p.status === 'menunggu_verifikasi' ? (
                    canVerifyPayment
                      ? `
                        <button class="btn btn-green btn-sm btn-verify" data-id="${p.id}" data-ok="true">✓ Validasi &amp; Kirim ke OB</button>
                        <button class="btn btn-danger btn-sm btn-verify" data-id="${p.id}" data-ok="false">✕ Tolak</button>
                      `
                      : '<span class="badge badge-amber">Menunggu Finance / Super Admin</span>'
                  ) : `<span style="color:var(--muted); font-size:12px;">${p.verifiedBy ? `Oleh: ${p.verifiedBy}` : 'Selesai diproses'}</span>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    ${state.previewProof ? `
      <div class="modal-backdrop" id="adm-proof-backdrop">
        <div class="modal-dialog" style="max-width:520px; text-align:center;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 style="margin:0; font-size:16px;">🖼️ Bukti Pembayaran Tamu</h3>
            <button type="button" id="btn-close-adm-proof" class="btn btn-outline btn-sm">✕ Tutup</button>
          </div>
          <img src="${state.previewProof}" alt="Bukti Pembayaran" style="max-width:100%; max-height:65vh; border-radius:10px; border:1px solid var(--border);" />
        </div>
      </div>
    ` : ''}
  `;

  content.querySelectorAll('.btn-adm-view-proof').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.previewProof = btn.dataset.url;
      renderAdminView(rootContainer, user, profile);
    });
  });

  content.querySelector('#btn-close-adm-proof')?.addEventListener('click', () => {
    state.previewProof = null;
    renderAdminView(rootContainer, user, profile);
  });

  content.querySelector('#adm-proof-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'adm-proof-backdrop') {
      state.previewProof = null;
      renderAdminView(rootContainer, user, profile);
    }
  });

  content.querySelectorAll('.btn-verify').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const approved = btn.dataset.ok === 'true';
        await api.verifyPayment(btn.dataset.id, approved, effectiveRole, user?.email || '');
        showToast(
          approved
            ? 'Pembayaran tervalidasi! Tugas persiapan kamar dikirim ke tim OB.'
            : 'Pembayaran ditolak.',
          approved ? 'success' : 'error'
        );
        renderAdminView(rootContainer, user, profile);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderBillingTab(content, reservations, rootContainer) {
  const waitingSettlement = reservations.filter((r) => r.status === 'penyelesaian_tagihan');

  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Administrasi &amp; Penyelesaian Tagihan (Check-out Bulanan)</h3>
      </div>
      ${waitingSettlement.length ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reservasi</th>
                <th>Penghuni</th>
                <th>Kamar</th>
                <th>Biaya Tambahan / Kerusakan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${waitingSettlement.map((r) => `
                <tr>
                  <td><strong>${r.id}</strong></td>
                  <td>${r.residentName}</td>
                  <td>${r.roomId}</td>
                  <td>${formatRupiah(r.extraCharges)}</td>
                  <td>
                    <button class="btn btn-teal btn-sm btn-settle" data-id="${r.id}">Selesaikan Tagihan &amp; Nonaktifkan Penghuni</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : '<p style="color:var(--muted);">Belum ada check-out bulanan yang menunggu penyelesaian tagihan.</p>'}
    </div>
  `;

  content.querySelectorAll('.btn-settle').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.settleMonthlyBilling(btn.dataset.id);
        showToast('Tagihan selesai, status penghuni menjadi tidak aktif, kamar kembali tersedia.', 'success');
        renderAdminView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderRoomsAndResidents(content, rooms, residents, rootContainer) {
  content.innerHTML = `
    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Daftar Kamar (${rooms.length})</h3>
        </div>
        <form id="form-add-room" class="form-row" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
          <input type="text" id="new-room-number" placeholder="No. Kamar (mis. B-205)" required style="flex:1; min-width:120px; padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
          <input type="number" id="new-room-floor" value="2" min="1" placeholder="Lantai" style="width:70px; padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
          <select id="new-room-type" style="padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
            <option value="ac">AC</option>
            <option value="kipas">Kipas</option>
          </select>
          <button type="submit" class="btn btn-primary btn-sm">+ Tambah Kamar</button>
        </form>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Kamar</th><th>Tipe</th><th>Lantai</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${rooms.map((r) => `
                <tr>
                  <td><strong>${r.number}</strong></td>
                  <td>
                    <select class="room-type-select" data-id="${r.id}" style="padding:3px 6px; border:1px solid var(--border); border-radius:4px;">
                      <option value="ac" ${r.type === 'ac' ? 'selected' : ''}>AC</option>
                      <option value="kipas" ${r.type === 'kipas' ? 'selected' : ''}>Kipas</option>
                    </select>
                  </td>
                  <td>Lantai ${r.floor}</td>
                  <td>
                    <select class="room-status-select" data-id="${r.id}" style="padding:3px 6px; border:1px solid var(--border); border-radius:4px;">
                      <option value="tersedia" ${r.status === 'tersedia' ? 'selected' : ''}>Tersedia</option>
                      <option value="terisi" ${r.status === 'terisi' ? 'selected' : ''}>Terisi</option>
                      <option value="maintenance" ${r.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
                    </select>
                  </td>
                  <td>
                    <button class="btn btn-danger btn-sm btn-delete-room" data-id="${r.id}">Hapus</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Daftar Penghuni (${residents.length})</h3>
        </div>
        <form id="form-add-resident" style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;">
          <input type="text" id="new-res-name" placeholder="Nama Lengkap" required style="padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
          <input type="text" id="new-res-phone" placeholder="No. HP" required style="padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
          <input type="text" id="new-res-id" placeholder="No KTM/NIP" required style="padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
          <select id="new-res-rental" style="padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
            <option value="harian">Harian</option>
            <option value="bulanan">Bulanan</option>
          </select>
          <select id="new-res-room" style="padding:6px 8px; border:1px solid var(--border); border-radius:6px;">
            <option value="">-- Pilih Kamar (Opsional) --</option>
            ${rooms.filter((r) => r.status === 'tersedia').map((r) => `<option value="${r.id}">${r.number} (${r.type.toUpperCase()})</option>`).join('')}
          </select>
          <button type="submit" class="btn btn-primary btn-sm">+ Tambah Penghuni</button>
        </form>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nama</th><th>Kamar</th><th>Sewa</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${residents.map((res) => `
                <tr>
                  <td>
                    <strong>${res.name}</strong>
                    <div style="font-size:11px; color:var(--muted);">${res.phone}</div>
                  </td>
                  <td>${res.roomId || '-'}</td>
                  <td>${res.rentalType}</td>
                  <td>${res.isActive ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-red">Tidak Aktif</span>'}</td>
                  <td style="display:flex; gap:4px;">
                    <button class="btn btn-outline btn-sm btn-toggle-res" data-id="${res.id}" data-active="${res.isActive}">${res.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
                    <button class="btn btn-danger btn-sm btn-delete-res" data-id="${res.id}">Hapus</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  content.querySelector('#form-add-room')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.createRoom({
        number: content.querySelector('#new-room-number').value,
        floor: Number(content.querySelector('#new-room-floor').value),
        type: content.querySelector('#new-room-type').value,
      });
      showToast('Kamar berhasil ditambahkan & disimpan.', 'success');
      renderAdminView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelectorAll('.room-type-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api.updateRoom(sel.dataset.id, { type: sel.value });
        showToast(`Tipe kamar ${sel.dataset.id} diperbarui.`, 'success');
        renderAdminView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  content.querySelectorAll('.room-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api.updateRoom(sel.dataset.id, { status: sel.value });
        showToast(`Status kamar ${sel.dataset.id} diperbarui.`, 'success');
        renderAdminView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  content.querySelectorAll('.btn-delete-room').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.deleteRoom(btn.dataset.id);
        showToast(`Kamar ${btn.dataset.id} dihapus.`, 'success');
        renderAdminView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  content.querySelector('#form-add-resident')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.createResident({
        name: content.querySelector('#new-res-name').value,
        phone: content.querySelector('#new-res-phone').value,
        identityNumber: content.querySelector('#new-res-id').value,
        rentalType: content.querySelector('#new-res-rental').value,
        roomId: content.querySelector('#new-res-room').value || null,
      });
      showToast('Penghuni berhasil ditambahkan & disimpan.', 'success');
      renderAdminView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelectorAll('.btn-toggle-res').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextActive = btn.dataset.active !== 'true';
      try {
        await api.updateResident(btn.dataset.id, { isActive: nextActive });
        showToast('Status penghuni diperbarui.', 'success');
        renderAdminView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  content.querySelectorAll('.btn-delete-res').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.deleteResident(btn.dataset.id);
        showToast('Penghuni berhasil dihapus.', 'success');
        renderAdminView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file bukti pengeluaran.'));
    reader.readAsDataURL(file);
  });
}

function renderExpensesTab(content, expenses = [], rootContainer) {
  const totalExpense = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const today = new Date().toISOString().slice(0, 10);

  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">💸 Input Pengeluaran &amp; Bukti</h3>
          <p style="margin:2px 0 0; font-size:12.5px; color:var(--muted);">Catat pengeluaran operasional asrama beserta bukti struk/nota ke database Supabase.</p>
        </div>
        <span class="badge badge-red">Total Pengeluaran: ${formatRupiah(totalExpense)}</span>
      </div>

      <form id="form-add-expense">
        <div class="form-grid">
          <div class="form-group">
            <label for="exp-title">Keterangan Pengeluaran</label>
            <input type="text" id="exp-title" placeholder="Contoh: Tagihan Listrik / Perbaikan AC A-101" required />
          </div>
          <div class="form-group">
            <label for="exp-category">Kategori</label>
            <select id="exp-category">
              <option value="Operasional">Operasional</option>
              <option value="Listrik & Air">Listrik &amp; Air</option>
              <option value="Perawatan Kamar">Perawatan Kamar</option>
              <option value="Kebersihan">Kebersihan</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div class="form-group">
            <label for="exp-amount">Nominal (Rp)</label>
            <input type="number" id="exp-amount" min="1000" step="1000" placeholder="150000" required />
          </div>
          <div class="form-group">
            <label for="exp-date">Tanggal Pengeluaran</label>
            <input type="date" id="exp-date" value="${today}" required />
          </div>
          <div class="form-group">
            <label for="exp-proof-file">Upload Bukti (Foto Struk / PDF, maks 2MB)</label>
            <input type="file" id="exp-proof-file" accept="image/*,.pdf" />
          </div>
          <div class="form-group">
            <label for="exp-notes">Catatan Tambahan (Opsional)</label>
            <input type="text" id="exp-notes" placeholder="Catatan singkat..." />
          </div>
        </div>
        <div style="margin-top:14px; display:flex; justify-content:flex-end;">
          <button type="submit" class="btn btn-primary">💾 Simpan Pengeluaran &amp; Bukti</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Riwayat Pengeluaran (${expenses.length})</h3>
      </div>
      ${
        expenses.length
          ? `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Keterangan</th>
                    <th>Kategori</th>
                    <th>Nominal</th>
                    <th>Bukti</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${expenses.map((exp) => `
                    <tr>
                      <td>${exp.expenseDate || '-'}</td>
                      <td>
                        <strong>${exp.title}</strong>
                        ${exp.notes ? `<div style="font-size:11.5px; color:var(--muted);">${exp.notes}</div>` : ''}
                      </td>
                      <td><span class="badge badge-gray">${exp.category}</span></td>
                      <td><strong>${formatRupiah(exp.amount)}</strong></td>
                      <td>
                        ${
                          exp.proofUrl
                            ? `<button type="button" class="btn btn-outline btn-sm btn-view-proof" data-id="${exp.id}">📎 Lihat Bukti</button>`
                            : '<span style="color:var(--muted); font-size:12px;">Tanpa bukti</span>'
                        }
                      </td>
                      <td>
                        <button type="button" class="btn btn-danger btn-sm btn-delete-exp" data-id="${exp.id}">Hapus</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `
          : '<p style="color:var(--muted);">Belum ada data pengeluaran yang dicatat.</p>'
      }
    </div>

    ${
      state.previewProof
        ? `
          <div class="modal-backdrop" id="proof-modal-backdrop">
            <div class="modal-dialog" role="dialog" aria-modal="true">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <h3 style="margin:0; font-size:16px;">📎 Bukti: ${state.previewProof.title}</h3>
                <button type="button" id="btn-close-proof" class="btn btn-outline btn-sm">✕ Tutup</button>
              </div>
              ${
                state.previewProof.proofUrl.startsWith('data:application/pdf')
                  ? `<iframe src="${state.previewProof.proofUrl}" style="width:100%; height:420px; border:1px solid var(--border); border-radius:10px;"></iframe>`
                  : `<img src="${state.previewProof.proofUrl}" alt="${state.previewProof.proofName || 'Bukti'}" style="width:100%; max-height:460px; object-fit:contain; border-radius:10px; border:1px solid var(--border);" />`
              }
            </div>
          </div>
        `
        : ''
    }
  `;

  content.querySelector('#form-add-expense')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileInput = content.querySelector('#exp-proof-file');
    const file = fileInput?.files?.[0] || null;
    let proofUrl = '';
    let proofName = '';

    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        showToast('Ukuran file bukti maksimal 2MB.', 'error');
        return;
      }
      proofName = file.name;
      proofUrl = await readFileAsDataUrl(file);
    }

    try {
      await api.createExpense({
        title: content.querySelector('#exp-title').value.trim(),
        category: content.querySelector('#exp-category').value,
        amount: Number(content.querySelector('#exp-amount').value),
        expenseDate: content.querySelector('#exp-date').value,
        notes: content.querySelector('#exp-notes').value.trim(),
        proofName,
        proofUrl,
      });
      showToast('Pengeluaran & bukti berhasil disimpan ke database.', 'success');
      renderAdminView(rootContainer);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  content.querySelectorAll('.btn-view-proof').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = expenses.find((x) => x.id === btn.dataset.id);
      if (found) {
        state.previewProof = found;
        renderAdminView(rootContainer);
      }
    });
  });

  const closeProof = () => {
    state.previewProof = null;
    renderAdminView(rootContainer);
  };
  content.querySelector('#btn-close-proof')?.addEventListener('click', closeProof);
  content.querySelector('#proof-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'proof-modal-backdrop') closeProof();
  });

  content.querySelectorAll('.btn-delete-exp').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.deleteExpense(btn.dataset.id);
        showToast('Data pengeluaran dihapus.', 'success');
        renderAdminView(rootContainer);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}
