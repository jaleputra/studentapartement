import { api } from '../api.js';
import { initMobileSidebarDrawer, renderBadge, showToast } from '../utils.js';

const state = {
  tab: 'today', // today | history
  selectedTaskId: null,
};

export async function renderObView(container) {
  const { tasks } = await api.getObTasks();
  const activeTasks = tasks.filter((t) => t.status !== 'selesai');
  const prepNotifications = activeTasks.filter((t) => t.type === 'cleaning_persiapan');
  const completedTasks = tasks.filter((t) => t.status === 'selesai');
  const selectedTask = tasks.find((t) => t.id === state.selectedTaskId);

  container.innerHTML = `
    <div class="portal-layout">
      <aside class="sidebar teal">
        <div class="sidebar-header">SA OB (OFFICE BOY)</div>
        <button class="nav-item ${state.tab === 'today' ? 'active' : ''}" data-tab="today">📋 Tugas Hari Ini (${activeTasks.length})</button>
        <button class="nav-item ${state.tab === 'history' ? 'active' : ''}" data-tab="history">🕘 Riwayat (${completedTasks.length})</button>
      </aside>

      <section class="content-area">
        ${prepNotifications.length ? `
          <div class="info-banner" style="background:#fef3c7; border-color:#f59e0b; color:#92400e;">
            <strong>🔔 Notifikasi Pembayaran Harian (${prepNotifications.length} Kamar Perlu Dibersihkan)</strong><br/>
            Ada tamu harian yang telah melakukan pembayaran. Segera bersihkan kamar <strong>${prepNotifications.map((n) => n.roomId).join(', ')}</strong> antara pukul <strong>12.00 – 14.00 WIB</strong> sebelum customer masuk.
          </div>
        ` : ''}
        ${state.tab === 'today' ? `
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">Tugas Hari Ini</h2>
              <button type="button" id="btn-ob-refresh" class="btn btn-outline btn-sm">🔄 Cek Notifikasi</button>
            </div>

            ${activeTasks.length ? activeTasks.map((t) => `
              <div style="border:1px solid var(--border); border-radius:10px; padding:14px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                <div>
                  <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
                    <strong style="font-size:16px; color:var(--navy);">Kamar ${t.roomId}</strong>
                    ${renderBadge(t.status)}
                  </div>
                  <div style="font-weight:600;">${t.title}</div>
                  <div style="font-size:13px; color:var(--muted);">${t.description}</div>
                </div>
                <div style="display:flex; gap:8px;">
                  ${t.status === 'belum_dikerjakan'
                    ? `<button class="btn btn-primary btn-sm btn-start-task" data-id="${t.id}">Mulai</button>`
                    : `<button class="btn btn-teal btn-sm btn-inspect-task" data-id="${t.id}">Lihat &amp; Selesaikan</button>`}
                </div>
              </div>
            `).join('') : '<p style="color:var(--muted);">Semua tugas hari ini sudah selesai! 🎉</p>'}
          </div>

          ${selectedTask && selectedTask.status === 'dalam_proses' ? `
            <div class="card">
              <div class="card-header">
                <h3 class="card-title">Form Pemeriksaan &amp; Penyelesaian — Kamar ${selectedTask.roomId}</h3>
              </div>
              <form id="form-complete-ob" data-id="${selectedTask.id}">
                <div style="display:flex; gap:18px; flex-wrap:wrap; margin-bottom:14px;">
                  <label><input type="checkbox" name="inventaris" checked /> Inventaris Lengkap</label>
                  <label><input type="checkbox" name="fasilitas" checked /> Fasilitas Berfungsi</label>
                  <label><input type="checkbox" name="kebersihan" checked /> Kebersihan Terpenuhi</label>
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>Biaya Kerusakan / Tambahan (Rp)</label>
                    <input type="number" name="damageFee" value="0" min="0" />
                  </div>
                  <div class="form-group">
                    <label>Catatan Pemeriksaan</label>
                    <input type="text" name="notes" placeholder="Contoh: Semua aman, kamar siap" />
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
        ` : `
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Riwayat Tugas OB</h3>
            </div>
            ${completedTasks.length ? `
              <table>
                <thead><tr><th>Kamar</th><th>Tugas</th><th>Catatan</th><th>Status</th></tr></thead>
                <tbody>
                  ${completedTasks.map((t) => `
                    <tr>
                      <td><strong>${t.roomId}</strong></td>
                      <td>${t.title}</td>
                      <td>${t.notes || '-'}</td>
                      <td>${renderBadge(t.status)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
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
      renderObView(container);
    });
  });

  container.querySelectorAll('.btn-start-task').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.startObTask(btn.dataset.id);
        state.selectedTaskId = btn.dataset.id;
        showToast('Tugas dimulai. Silakan lengkapi checklist pemeriksaan.', 'success');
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
    const form = e.target;
    const fd = new FormData(form);
    const payload = {
      checklist: {
        inventaris: form.inventaris.checked,
        fasilitas: form.fasilitas.checked,
        kebersihan: form.kebersihan.checked,
      },
      damageFee: Number(fd.get('damageFee') || 0),
      notes: fd.get('notes') || '',
    };
    try {
      await api.completeObTask(form.dataset.id, payload);
      state.selectedTaskId = null;
      showToast('Tugas OB selesai! Status kamar & reservasi diperbarui.', 'success');
      renderObView(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
