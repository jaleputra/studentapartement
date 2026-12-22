import { api } from '../api.js';
import { formatRupiah, initMobileSidebarDrawer, renderBadge, renderProcessTimeline, showToast } from '../utils.js';

const state = {
  tab: 'today', // today | monitoring | history
  selectedTaskId: null,
};

function renderTaskCard(t) {
  const isCheckout = t.type === 'pemeriksaan_checkout';
  const typeBadge = isCheckout
    ? '<span class="badge badge-amber">🚪 CHECK-OUT</span>'
    : '<span class="badge badge-blue">🛏️ CHECK-IN</span>';
  return `
    <div style="border:1px solid ${isCheckout ? '#f59e0b' : 'var(--border)'}; background:${isCheckout ? '#fffbeb' : '#fff'}; border-radius:10px; padding:14px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
      <div>
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
          <strong style="font-size:16px; color:var(--navy);">Kamar ${t.roomId}</strong>
          ${typeBadge}
          ${renderBadge(t.status)}
        </div>
        <div style="font-weight:600;">${t.title}</div>
        <div style="font-size:13px; color:var(--muted);">${t.description}</div>
      </div>
      <div style="display:flex; gap:8px;">
        ${t.status === 'belum_dikerjakan'
          ? `<button class="btn btn-primary btn-sm btn-start-task" data-id="${t.id}">Mulai</button>`
          : `<button class="btn btn-green btn-sm btn-inspect-task" data-id="${t.id}">Lihat &amp; Selesaikan</button>`}
      </div>
    </div>
  `;
}

export async function renderObView(container) {
  const [{ tasks }, { reservations }, { payments }] = await Promise.all([
    api.getObTasks(),
    api.getReservations().catch(() => ({ reservations: [] })),
    api.getPayments().catch(() => ({ payments: [] })),
  ]);
  const activeTasks = tasks.filter((t) => t.status !== 'selesai');
  const checkinTasks = activeTasks.filter((t) => t.type !== 'pemeriksaan_checkout');
  const checkoutTasks = activeTasks.filter((t) => t.type === 'pemeriksaan_checkout');
  const completedTasks = tasks.filter((t) => t.status === 'selesai');
  const selectedTask = tasks.find((t) => t.id === state.selectedTaskId);
  const isSelectedCheckout = selectedTask?.type === 'pemeriksaan_checkout';

  container.innerHTML = `
    <div class="portal-layout">
      <aside class="sidebar teal">
        <div class="sidebar-header">SA OB (OFFICE BOY)</div>
        <button class="nav-item ${state.tab === 'today' ? 'active' : ''}" data-tab="today">📋 Tugas Hari Ini (${activeTasks.length})</button>
        <button class="nav-item ${state.tab === 'monitoring' ? 'active' : ''}" data-tab="monitoring">📊 Monitoring Timeline (${reservations.length})</button>
        <button class="nav-item ${state.tab === 'history' ? 'active' : ''}" data-tab="history">🕘 Riwayat (${completedTasks.length})</button>
      </aside>

      <section class="content-area">
        ${checkinTasks.length ? `
          <div class="info-banner" style="background:#eff6ff; border-color:#60a5fa; color:#1e40af; margin-bottom:10px;">
            <strong>🔔 Notifikasi Persiapan Check-in (${checkinTasks.length} Kamar)</strong><br/>
            Pembayaran sudah tervalidasi Finance. Segera bersihkan kamar <strong>${checkinTasks.map((n) => n.roomId).join(', ')}</strong> sebelum customer masuk.
          </div>
        ` : ''}
        ${checkoutTasks.length ? `
          <div class="info-banner" style="background:#fef3c7; border-color:#f59e0b; color:#92400e; margin-bottom:10px;">
            <strong>🚪 Notifikasi Check-out (${checkoutTasks.length} Kamar)</strong><br/>
            Tamu kamar <strong>${checkoutTasks.map((n) => n.roomId).join(', ')}</strong> mengajukan check-out. Lakukan <strong>pengecekan fasilitas, pembersihan kamar, dan pengembalian kunci</strong>.
          </div>
        ` : ''}

        ${state.tab === 'today' ? `
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">🛏️ Tugas Persiapan Check-in (${checkinTasks.length})</h2>
              <button type="button" id="btn-ob-refresh" class="btn btn-outline btn-sm">🔄 Cek Notifikasi</button>
            </div>
            ${checkinTasks.length
              ? checkinTasks.map(renderTaskCard).join('')
              : '<p style="color:var(--muted); margin:0;">Tidak ada tugas persiapan check-in saat ini.</p>'}
          </div>

          <div class="card">
            <div class="card-header">
              <h2 class="card-title">🚪 Tugas Check-out — Cek Fasilitas, Bersih &amp; Kunci (${checkoutTasks.length})</h2>
            </div>
            ${checkoutTasks.length
              ? checkoutTasks.map(renderTaskCard).join('')
              : '<p style="color:var(--muted); margin:0;">Tidak ada tugas pemeriksaan check-out saat ini.</p>'}
          </div>

          ${selectedTask && selectedTask.status === 'dalam_proses' ? `
            <div class="card">
              <div class="card-header">
                <h3 class="card-title">
                  ${isSelectedCheckout
                    ? `🚪 Laporan Pemeriksaan Check-out — Kamar ${selectedTask.roomId}`
                    : `🛏️ Konfirmasi Persiapan Check-in — Kamar ${selectedTask.roomId}`}
                </h3>
              </div>
              <form id="form-complete-ob" data-id="${selectedTask.id}" data-is-checkout="${isSelectedCheckout ? 'true' : 'false'}">
                <div style="display:flex; gap:18px; flex-wrap:wrap; margin-bottom:14px;">
                  <label><input type="checkbox" name="inventaris" checked /> Inventaris Lengkap</label>
                  <label><input type="checkbox" name="fasilitas" checked /> Pengecekan Fasilitas Aman</label>
                  <label><input type="checkbox" name="kebersihan" checked /> Pembersihan Kamar Selesai</label>
                  ${isSelectedCheckout ? `<label><input type="checkbox" name="kunci" checked /> Siap Serah Terima Kunci</label>` : ''}
                </div>
                <div class="form-grid">
                  ${isSelectedCheckout ? `
                    <div class="form-group">
                      <label>Biaya Pergantian / Kerusakan (Rp)</label>
                      <input type="number" name="damageFee" value="0" min="0" />
                      <span style="font-size:11.5px; color:var(--muted);">Isi 0 jika tidak ada pergantian (kunci langsung bisa diserahterimakan). Jika &gt; 0, tagihan otomatis dikirim ke Customer &amp; Finance.</span>
                    </div>
                  ` : `<input type="hidden" name="damageFee" value="0" />`}
                  <div class="form-group" ${!isSelectedCheckout ? 'style="grid-column:1 / -1;"' : ''}>
                    <label>Catatan ${isSelectedCheckout ? 'Pemeriksaan Check-out' : 'Persiapan Kamar'}</label>
                    <input type="text" name="notes" placeholder="${isSelectedCheckout ? 'Contoh: Semua aman / Lampu kamar mandi pecah' : 'Contoh: Kamar bersih & siap dihuni'}" />
                  </div>
                </div>
                <div style="margin-top:14px; display:flex; gap:10px;">
                  <button type="submit" class="btn btn-green">✓ Selesaikan Tugas OB</button>
                  <button type="button" class="btn btn-outline" id="btn-cancel-ob">Tutup</button>
                </div>
              </form>
            </div>
          ` : ''}

          <div class="ob-footer-banner">
            ✅ Terima kasih telah membantu menjaga kualitas Student Apartment!
          </div>
        ` : state.tab === 'monitoring' ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">📊 Monitoring Timeline Proses Semua Kamar</h3>
                <p style="margin:4px 0 0; font-size:12.5px; color:var(--muted);">
                  Icon hitam putih = proses belum berjalan; icon berwarna = proses sedang/sudah berjalan.
                </p>
              </div>
              <button type="button" id="btn-ob-refresh" class="btn btn-outline btn-sm">🔄 Muat Ulang</button>
            </div>
            ${reservations.length ? reservations.map((r) => `
              <div style="border:1px solid var(--border-light); border-radius:10px; padding:10px 12px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                  <div><strong>Kamar ${r.roomId}</strong> • ${r.residentName} (${r.occupants} org • ${r.rentalType})</div>
                  <div>${renderBadge(r.status)}</div>
                </div>
                ${renderProcessTimeline(r, payments, tasks)}
              </div>
            `).join('') : '<p style="color:var(--muted); margin:0;">Belum ada reservasi untuk dimonitor.</p>'}
          </div>
        ` : `
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Riwayat Tugas OB</h3>
            </div>
            ${completedTasks.length ? `
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Kamar</th><th>Jenis</th><th>Tugas</th><th>Biaya Ganti</th><th>Catatan</th><th>Status</th></tr></thead>
                  <tbody>
                    ${completedTasks.map((t) => `
                      <tr>
                        <td><strong>${t.roomId}</strong></td>
                        <td>${t.type === 'pemeriksaan_checkout' ? '<span class="badge badge-amber">Check-out</span>' : '<span class="badge badge-blue">Check-in</span>'}</td>
                        <td>${t.title}</td>
                        <td>${t.damageFee > 0 ? formatRupiah(t.damageFee) : '-'}</td>
                        <td>${t.notes || '-'}</td>
                        <td>${renderBadge(t.status)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            ` : '<p style="color:var(--muted);">Belum ada riwayat tugas yang selesai.</p>'}
          </div>
        `}
      </section>
    </div>
  `;

  initMobileSidebarDrawer(container, 'SA OB PANEL');

  container.querySelector('#btn-ob-refresh')?.addEventListener('click', () => {
    renderObView(container);
  });

  container.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      state.selectedTaskId = null;
      renderObView(container);
    });
  });

  container.querySelectorAll('.btn-start-task').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.startObTask(btn.dataset.id);
        state.selectedTaskId = btn.dataset.id;
        showToast('Tugas OB dimulai! Silakan isi checklist & selesaikan.', 'info');
        renderObView(container);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('.btn-inspect-task').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedTaskId = btn.dataset.id;
      renderObView(container);
    });
  });

  container.querySelector('#btn-cancel-ob')?.addEventListener('click', () => {
    state.selectedTaskId = null;
    renderObView(container);
  });

  container.querySelector('#form-complete-ob')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const isCheckout = e.target.dataset.isCheckout === 'true';
    const damageFee = Number(fd.get('damageFee') || 0);
    const payload = {
      checklist: {
        inventaris: fd.get('inventaris') === 'on',
        fasilitas: fd.get('fasilitas') === 'on',
        kebersihan: fd.get('kebersihan') === 'on',
      },
      damageFee,
      notes: String(fd.get('notes') || '').trim(),
    };
    try {
      await api.completeObTask(e.target.dataset.id, payload);
      state.selectedTaskId = null;
      if (isCheckout && damageFee > 0) {
        showToast(
          `Hasil check-out dilaporkan! Tagihan pergantian ${formatRupiah(damageFee)} dikirim ke Customer & Finance.`,
          'info',
        );
      } else if (isCheckout) {
        showToast('Check-out selesai (tanpa biaya pergantian)! Kunci diserahterimakan & kamar kembali tersedia.', 'success');
      } else {
        showToast('Persiapan kamar selesai! Status menjadi Kamar Ready & PIN aktif untuk customer.', 'success');
      }
      renderObView(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
