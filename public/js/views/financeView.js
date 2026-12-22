import { api } from '../api.js';
import { formatRupiah, initMobileSidebarDrawer, renderBadge, renderProcessTimeline, showToast } from '../utils.js';

const state = {
  tab: 'payments', // payments | monitoring
  previewProofUrl: null,
  selectedPaymentId: null,
};

function escapeHtml(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function renderFinanceView(container, user = null, profile = null) {
  const [{ payments }, { reservations }, { residents }, { tasks: obTasks }] = await Promise.all([
    api.getPayments(),
    api.getReservations(),
    api.getResidents().catch(() => ({ residents: [] })),
    api.getObTasks().catch(() => ({ tasks: [] })),
  ]);

  const pendingPayments = payments.filter((p) => p.status === 'menunggu_verifikasi');
  const actorRole = profile?.role || 'finance';
  const verifierEmail = user?.email || '';

  const selectedPayment = state.selectedPaymentId
    ? payments.find((p) => p.id === state.selectedPaymentId) || null
    : null;
  const selectedReservation = selectedPayment
    ? reservations.find((r) => r.id === selectedPayment.reservationId) || null
    : null;
  const selectedResident = selectedReservation
    ? residents.find((res) => res.id === selectedReservation.residentId) || null
    : null;
  const guest2 =
    selectedReservation && Array.isArray(selectedReservation.additionalOccupants)
      ? selectedReservation.additionalOccupants[0]
      : null;

  container.innerHTML = `
    <div class="portal-layout">
      <aside class="sidebar">
        <div class="sidebar-header">SA FINANCE PANEL</div>
        <button class="nav-item ${state.tab === 'payments' ? 'active' : ''}" data-tab="payments">
          💼 Validasi Pembayaran ${pendingPayments.length ? `(${pendingPayments.length})` : ''}
        </button>
        <button class="nav-item ${state.tab === 'monitoring' ? 'active' : ''}" data-tab="monitoring">
          📊 Monitoring Timeline (${reservations.length})
        </button>
      </aside>

      <section class="content-area">
        ${state.tab === 'payments' ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">💼 Validasi Bukti Pembayaran Tamu (Finance)</h2>
                <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                  Klik baris data untuk melihat <strong>detail lengkap tamu</strong> &amp; foto bukti bayar. Setelah divalidasi, tugas persiapan kamar otomatis diteruskan ke tim OB.
                </p>
              </div>
              <button type="button" id="btn-fin-refresh" class="btn btn-outline btn-sm">🔄 Muat Ulang</button>
            </div>

            ${payments.length ? `
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Tamu</th>
                      <th>Kamar</th>
                      <th>Nominal</th>
                      <th>Bukti Bayar</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${payments.map((p) => `
                      <tr class="fin-payment-row" data-id="${escapeHtml(p.id)}" style="cursor:pointer;" title="Klik untuk melihat detail data tamu">
                        <td><strong>${escapeHtml(p.id)}</strong></td>
                        <td>
                          <strong>${escapeHtml(p.residentName)}</strong>
                          <div style="font-size:11px; color:var(--muted);">Klik untuk detail tamu</div>
                        </td>
                        <td>${escapeHtml(p.roomId || '-')}</td>
                        <td>${formatRupiah(p.amount)}</td>
                        <td>
                          ${p.proofUrl
                            ? `
                              <div style="display:flex; align-items:center; gap:8px;">
                                <img src="${p.proofUrl}" alt="Thumbnail Bukti Bayar" class="btn-view-proof" data-url="${p.proofUrl}" style="width:42px; height:42px; object-fit:cover; border-radius:6px; border:1px solid var(--border); cursor:zoom-in;" />
                                <button type="button" class="btn btn-outline btn-sm btn-view-proof" data-url="${p.proofUrl}">Lihat Foto</button>
                              </div>
                            `
                            : '<span style="font-size:12px; color:var(--muted);">Tanpa lampiran</span>'}
                        </td>
                        <td>${renderBadge(p.status)}</td>
                        <td>
                          ${p.status === 'menunggu_verifikasi' ? `
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                              <button type="button" class="btn btn-green btn-sm btn-fin-verify" data-id="${escapeHtml(p.id)}" data-ok="true">✓ Validasi &amp; Kirim ke OB</button>
                              <button type="button" class="btn btn-danger btn-sm btn-fin-verify" data-id="${escapeHtml(p.id)}" data-ok="false">✕ Tolak</button>
                            </div>
                          ` : `<span style="font-size:12px; color:var(--muted);">${p.verifiedBy ? `Oleh: ${escapeHtml(p.verifiedBy)}` : 'Selesai'}</span>`}
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            ` : '<p style="color:var(--muted);">Belum ada pembayaran masuk.</p>'}
          </div>
        ` : `
          <div class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">📊 Monitoring Timeline Proses Semua Kamar</h2>
                <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                  Icon hitam putih menandakan proses belum berjalan; icon berwarna menandakan proses sedang/sudah berjalan.
                </p>
              </div>
              <button type="button" id="btn-fin-refresh" class="btn btn-outline btn-sm">🔄 Muat Ulang</button>
            </div>
            ${reservations.length ? reservations.map((r) => {
              return `
                <div style="border:1px solid var(--border-light); border-radius:12px; padding:12px; margin-bottom:12px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                    <div><strong>Kamar ${escapeHtml(r.roomId)}</strong> • ${escapeHtml(r.residentName)} (${r.occupants} org • ${escapeHtml(r.rentalType)})</div>
                    <div>${renderBadge(r.status)}</div>
                  </div>
                  ${renderProcessTimeline(r, payments, obTasks)}
                </div>
              `;
            }).join('') : '<p style="color:var(--muted);">Belum ada data reservasi untuk dimonitor.</p>'}
          </div>
        `}

        ${selectedPayment ? `
          <div class="modal-backdrop" id="fin-detail-backdrop">
            <div class="modal-dialog" style="max-width:640px; max-height:90vh; overflow-y:auto;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
                <div>
                  <h3 style="margin:0; font-size:17px;">👤 Detail Data Tamu &amp; Pembayaran</h3>
                  <div style="font-size:12px; color:var(--muted);">ID Pembayaran: <strong>${escapeHtml(selectedPayment.id)}</strong> • Kamar <strong>${escapeHtml(selectedPayment.roomId || '-')}</strong></div>
                </div>
                <button type="button" id="btn-close-fin-detail" class="btn btn-outline btn-sm">✕ Tutup</button>
              </div>

              <div class="grid-2" style="gap:10px; margin-bottom:12px;">
                <div style="background:#fafafa; border:1px solid var(--border-light); border-radius:10px; padding:12px; font-size:13px; display:grid; gap:4px;">
                  <div style="font-weight:700; margin-bottom:2px;">Data Tamu Utama</div>
                  <div>Nama: <strong>${escapeHtml(selectedResident?.name || selectedReservation?.residentName || selectedPayment.residentName)}</strong></div>
                  <div>Kategori: <strong>${escapeHtml(selectedResident?.occupantCategory || selectedReservation?.occupantCategory || '-')}</strong></div>
                  <div>Jenis Kelamin: <strong>${escapeHtml(selectedResident?.gender || selectedReservation?.gender || '-')}</strong></div>
                  <div>No. HP: <strong>${escapeHtml(selectedResident?.phone || '-')}</strong></div>
                  <div>Email: <strong>${escapeHtml(selectedResident?.email || selectedReservation?.userEmail || '-')}</strong></div>
                  <div>No. KTP/KTM/NIP: <strong>${escapeHtml(selectedResident?.identityNumber || '-')}</strong></div>
                </div>

                <div style="background:#fafafa; border:1px solid var(--border-light); border-radius:10px; padding:12px; font-size:13px; display:grid; gap:4px;">
                  <div style="font-weight:700; margin-bottom:2px;">Detail Reservasi &amp; Tagihan</div>
                  <div>ID Reservasi: <strong>${escapeHtml(selectedPayment.reservationId || '-')}</strong></div>
                  <div>Tipe Sewa: <strong>${escapeHtml(selectedReservation?.rentalType || '-')}</strong> (${selectedReservation?.occupants || 1} orang)</div>
                  <div>Check-in: <strong>${escapeHtml(selectedReservation?.checkInDate || '-')} ${escapeHtml(selectedReservation?.checkInTime || '')}</strong></div>
                  <div>Check-out: <strong>${escapeHtml(selectedReservation?.checkOutDate || '-')} ${escapeHtml(selectedReservation?.checkOutTime || '')}</strong></div>
                  <div>Nominal: <strong>${formatRupiah(selectedPayment.amount)}</strong></div>
                  <div>Status: ${renderBadge(selectedPayment.status)}</div>
                </div>
              </div>

              ${guest2 ? `
                <div style="background:#fafafa; border:1px solid var(--border-light); border-radius:10px; padding:10px 12px; margin-bottom:12px; font-size:13px;">
                  <strong>Data Penghuni 2:</strong> ${escapeHtml(guest2.name || '-')} • HP: ${escapeHtml(guest2.phone || '-')} • KTP/KTM: ${escapeHtml(guest2.identityNumber || '-')} (${escapeHtml(guest2.occupantCategory || '-')})
                </div>
              ` : ''}

              ${selectedReservation ? `
                <div style="margin-bottom:12px;">
                  <div style="font-size:12.5px; font-weight:700; margin-bottom:4px;">📍 Timeline Proses</div>
                  ${renderProcessTimeline(selectedReservation, payments, obTasks)}
                </div>
              ` : ''}

              <div style="background:#fafafa; border:1px solid var(--border-light); border-radius:10px; padding:12px; text-align:center; margin-bottom:12px;">
                <div style="font-size:12.5px; font-weight:700; margin-bottom:8px; text-align:left;">🖼️ Foto Bukti Pembayaran</div>
                ${selectedPayment.proofUrl
                  ? `
                    <img src="${selectedPayment.proofUrl}" alt="Bukti Pembayaran" style="max-width:100%; max-height:320px; object-fit:contain; border-radius:10px; border:1px solid var(--border); background:#fff;" />
                    ${selectedPayment.proofName ? `<div style="font-size:11.5px; color:var(--muted); margin-top:6px;">File: ${escapeHtml(selectedPayment.proofName)}</div>` : ''}
                  `
                  : '<div style="font-size:12.5px; color:var(--muted); padding:14px 0;">Tidak ada foto bukti bayar pada transaksi ini.</div>'}
              </div>

              ${selectedPayment.status === 'menunggu_verifikasi' ? `
                <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
                  <button type="button" class="btn btn-danger btn-sm btn-fin-verify" data-id="${escapeHtml(selectedPayment.id)}" data-ok="false">✕ Tolak Pembayaran</button>
                  <button type="button" class="btn btn-green btn-sm btn-fin-verify" data-id="${escapeHtml(selectedPayment.id)}" data-ok="true">✓ Validasi &amp; Kirim ke OB</button>
                </div>
              ` : ''}
            </div>
          </div>
        ` : ''}

        ${state.previewProofUrl ? `
          <div class="modal-backdrop" id="fin-proof-backdrop">
            <div class="modal-dialog" style="max-width:560px; text-align:center;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <h3 style="margin:0; font-size:16px;">🖼️ Bukti Pembayaran Tamu</h3>
                <button type="button" id="btn-close-fin-proof" class="btn btn-outline btn-sm">✕ Tutup</button>
              </div>
              <img src="${state.previewProofUrl}" alt="Bukti Pembayaran" style="max-width:100%; max-height:70vh; border-radius:10px; border:1px solid var(--border); background:#fff;" />
            </div>
          </div>
        ` : ''}
      </section>
    </div>
  `;

  initMobileSidebarDrawer(container, 'SA FINANCE PANEL');

  container.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      state.selectedPaymentId = null;
      renderFinanceView(container, user, profile);
    });
  });

  container.querySelector('#btn-fin-refresh')?.addEventListener('click', () => {
    renderFinanceView(container, user, profile);
  });

  container.querySelectorAll('.fin-payment-row').forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.btn-fin-verify') || e.target.closest('.btn-view-proof')) return;
      state.selectedPaymentId = row.dataset.id;
      renderFinanceView(container, user, profile);
    });
  });

  container.querySelector('#btn-close-fin-detail')?.addEventListener('click', () => {
    state.selectedPaymentId = null;
    renderFinanceView(container, user, profile);
  });

  container.querySelector('#fin-detail-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'fin-detail-backdrop') {
      state.selectedPaymentId = null;
      renderFinanceView(container, user, profile);
    }
  });

  container.querySelectorAll('.btn-view-proof').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.previewProofUrl = btn.dataset.url;
      renderFinanceView(container, user, profile);
    });
  });

  container.querySelector('#btn-close-fin-proof')?.addEventListener('click', () => {
    state.previewProofUrl = null;
    renderFinanceView(container, user, profile);
  });

  container.querySelector('#fin-proof-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'fin-proof-backdrop') {
      state.previewProofUrl = null;
      renderFinanceView(container, user, profile);
    }
  });

  container.querySelectorAll('.btn-fin-verify').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        const approved = btn.dataset.ok === 'true';
        await api.verifyPayment(btn.dataset.id, approved, actorRole, verifierEmail);
        state.selectedPaymentId = null;
        showToast(
          approved
            ? 'Pembayaran divalidasi! Tugas persiapan kamar dikirim ke tim OB.'
            : 'Pembayaran ditolak.',
          approved ? 'success' : 'error',
        );
        renderFinanceView(container, user, profile);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}
