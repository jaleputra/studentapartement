import { api } from '../api.js';
import { formatRupiah, showToast } from '../utils.js';

const viewState = {
  tab: 'rooms', // rooms | homepage | roles
  selectedRoomId: null,
  selectedFloor: null,
};

function compressImageToDataUrl(file, maxWidth = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function compressLogoToDataUrl(file, maxWidth = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (file.type === 'image/svg+xml' && result.length <= 180000) {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('File bukan gambar logo yang valid.'));
      img.src = result;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file logo.'));
    reader.readAsDataURL(file);
  });
}

function renderFloorChipsHtml(counts, rentalTypes) {
  return counts
    .map((countVal, idx) => {
      const rt = rentalTypes[idx] || (idx === 0 ? 'harian' : 'bulanan');
      return `
        <div class="settings-floor-chip">
          <label for="fc-${idx + 1}">Lt.${idx + 1}</label>
          <input type="number" id="fc-${idx + 1}" class="floor-count-input" data-floor="${idx + 1}" min="1" max="50" value="${countVal || 6}" required />
          <select class="floor-rental-select" data-floor="${idx + 1}">
            <option value="harian" ${rt === 'harian' ? 'selected' : ''}>Harian</option>
            <option value="bulanan" ${rt === 'bulanan' ? 'selected' : ''}>Bulanan</option>
            <option value="campuran" ${rt === 'campuran' ? 'selected' : ''}>Campuran</option>
          </select>
        </div>
      `;
    })
    .join('');
}

export async function renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged, onLogoUpdated }) {
  const isSuperAdmin =
    profile?.role === 'super_admin' ||
    String(user?.email || '').trim().toLowerCase() === 'jaleputra69@gmail.com';
  let profiles = [];
  let dormSettings = null;
  let rooms = [];
  let loadError = null;

  try {
    const [profilesRes, settingsRes, roomsRes] = await Promise.all([
      api.listProfiles(user.id),
      api.getDormSettings().catch(() => ({ dormSettings: null })),
      api.getRooms().catch(() => ({ rooms: [] })),
    ]);
    profiles = profilesRes.profiles || [];
    dormSettings = settingsRes.dormSettings;
    rooms = roomsRes.rooms || [];
  } catch (err) {
    loadError = err.message;
  }

  const ds = dormSettings || {
    dormName: 'Student Apartment Takumi',
    floorsCount: 2,
    roomsPerFloor: 6,
    floorCounts: [6, 6],
    floorRentalTypes: ['harian', 'bulanan'],
    dailyKipasFirstDay: 75000,
    dailyKipasNextDay: 50000,
    dailyAcFirstDay: 150000,
    dailyAcNextDay: 100000,
    monthlyKipasRate: 400000,
    monthlyAcSingleRate: 1000000,
    monthlyAcPerPersonRate: 600000,
    facilitiesKipas: 'Kipas Angin, Kasur Single, Lemari, Meja Belajar, Wi-Fi',
    facilitiesAc: 'AC, Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Dalam',
    qrisMerchantName: 'Student Apartment QRIS',
    logoUrl: '/images/logo-takumi.svg',
    heroImageUrl: '/images/hero-apartment.jpg',
    galleryRoomImageUrl: '/images/room-ac.jpg',
    galleryLoungeImageUrl: '/images/lounge-study.jpg',
    address: 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis',
    partners: [],
    homeContent: {},
  };

  const hc = ds.homeContent || {};
  const testimonials = Array.isArray(hc.testimonials) && hc.testimonials.length === 3
    ? hc.testimonials
    : [
        { name: 'Rizky Pratama', role: 'Mahasiswa', quote: 'Kamarnya super bersih dan tenang buat belajar. Proses bookingnya cepat banget, tinggal pilih kamar di denah terus bayar QRIS.' },
        { name: 'Ayu Lestari', role: 'Pemagang', quote: 'Suka banget sama suasana Japandi-nya yang cozy! Pintu pakai PIN Smart Door jadi terasa aman dan praktis tanpa bawa kunci fisik.' },
        { name: 'Dimas Wijaya', role: 'Staff Minori Group', quote: 'Lokasi strategis dan fasilitas lengkap. Ruang belajarnya nyaman untuk kerja remote atau diskusi sore.' },
      ];

  const floorCounts = Array.isArray(ds.floorCounts) && ds.floorCounts.length
    ? ds.floorCounts
    : Array.from({ length: ds.floorsCount || 2 }, () => ds.roomsPerFloor || 6);

  const floorRentalTypes = Array.isArray(ds.floorRentalTypes) && ds.floorRentalTypes.length
    ? ds.floorRentalTypes
    : Array.from({ length: ds.floorsCount || 2 }, (_, idx) => (idx === 0 ? 'harian' : 'bulanan'));

  const floorsMap = new Map();
  [...rooms]
    .sort((a, b) => a.floor - b.floor || a.number.localeCompare(b.number))
    .forEach((r) => {
      if (!floorsMap.has(r.floor)) floorsMap.set(r.floor, []);
      floorsMap.get(r.floor).push(r);
    });

  const selectedRoom = rooms.find((r) => r.id === viewState.selectedRoomId) || null;

  container.innerHTML = `
    <div class="profile-shell" style="display:flex; flex-direction:column; gap:18px;">
      <!-- Header Tab Pengaturan -->
      <div class="card" style="padding:14px 18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn ${viewState.tab === 'rooms' ? 'btn-primary' : 'btn-outline'} btn-sm settings-tab-btn" data-stab="rooms">
              🏢 Setting Kamar
            </button>
            <button type="button" class="btn ${viewState.tab === 'homepage' ? 'btn-primary' : 'btn-outline'} btn-sm settings-tab-btn" data-stab="homepage">
              🏡 Setting Home Page
            </button>
            <button type="button" class="btn ${viewState.tab === 'roles' ? 'btn-primary' : 'btn-outline'} btn-sm settings-tab-btn" data-stab="roles">
              👥 Akun &amp; Role
            </button>
          </div>
          <div style="display:flex; gap:8px;">
            <button id="btn-home-portal" class="btn btn-outline btn-sm">🏠 Home</button>
            <button id="btn-refresh-roles" class="btn btn-outline btn-sm">🔄 Muat Ulang</button>
          </div>
        </div>
      </div>

      ${viewState.tab === 'rooms' ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🏨 Setting Kamar (Jumlah per Lantai, Tarif &amp; Fasilitas)</h2>
              <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                Atur jumlah kamar dan tipe sewa (Harian/Bulanan) tiap lantai, tarif standar, serta fasilitas kamar.
              </p>
            </div>
          </div>

          <form id="form-dorm-settings" class="settings-compact-form">
            <div class="settings-top-split">
              <div style="display:flex; flex-direction:column; gap:10px;">
                <div class="settings-grid-3">
                  <div class="form-group">
                    <label for="ds-qris-merchant">Nama Merchant QRIS</label>
                    <input type="text" id="ds-qris-merchant" value="${ds.qrisMerchantName}" required />
                  </div>
                  <div class="form-group">
                    <label for="ds-floors">Jumlah Lantai</label>
                    <input type="number" id="ds-floors" min="1" max="20" value="${ds.floorsCount}" required />
                  </div>
                  <div class="form-group">
                    <label for="ds-room-mode">Tipe Default Generate</label>
                    <select id="ds-room-mode">
                      <option value="mixed">Campuran (Ganjil AC)</option>
                      <option value="ac">Semua AC</option>
                      <option value="kipas">Semua Kipas</option>
                    </select>
                  </div>
                </div>
                <div class="form-group">
                  <label for="ds-qris-file">Gambar QRIS Pembayaran</label>
                  <div class="settings-qris-inline">
                    <input type="file" id="ds-qris-file" accept="image/*" style="flex:1; min-width:0;" />
                    <input type="hidden" id="val-qris-img" value="${ds.qrisImageUrl || ''}" />
                    <img id="preview-qris-img" src="${ds.qrisImageUrl || ''}" alt="Preview QRIS" class="${ds.qrisImageUrl ? '' : 'hidden'}" style="width:40px; height:40px; object-fit:contain; border-radius:6px; border:1px solid var(--border); background:#fff; padding:2px;" />
                    <span id="qris-status-text" style="font-size:11.5px; color:var(--muted); white-space:nowrap;">${ds.qrisImageUrl ? 'QRIS aktif' : 'QR otomatis'}</span>
                    ${ds.qrisImageUrl ? '<button type="button" id="btn-clear-qris" class="btn btn-outline btn-sm">Hapus</button>' : ''}
                  </div>
                </div>
              </div>

              <div>
                <label style="font-size:12px; font-weight:600; color:var(--muted); display:block; margin-bottom:5px;">Jumlah Kamar &amp; Tipe Sewa per Lantai (Harian / Bulanan)</label>
                <div id="floor-counts-grid" class="settings-floor-strip">
                  ${renderFloorChipsHtml(
                    Array.from({ length: ds.floorsCount }, (_, idx) => floorCounts[idx] || 6),
                    floorRentalTypes,
                  )}
                </div>
              </div>
            </div>

            <hr class="settings-section-divider" />
            <h4 class="settings-section-title">💰 Tarif Standar Harian &amp; Bulanan (Rp)</h4>
            <div class="settings-grid-4">
              <div class="form-group">
                <label for="ds-daily-kipas-1">Harian Kipas Hr-1 (/org)</label>
                <input type="number" id="ds-daily-kipas-1" min="0" step="1000" value="${ds.dailyKipasFirstDay}" required />
              </div>
              <div class="form-group">
                <label for="ds-daily-kipas-2">Harian Kipas Hr-2+ (/org)</label>
                <input type="number" id="ds-daily-kipas-2" min="0" step="1000" value="${ds.dailyKipasNextDay}" required />
              </div>
              <div class="form-group">
                <label for="ds-daily-ac-1">Harian AC Hr-1 (/org)</label>
                <input type="number" id="ds-daily-ac-1" min="0" step="1000" value="${ds.dailyAcFirstDay}" required />
              </div>
              <div class="form-group">
                <label for="ds-daily-ac-2">Harian AC Hr-2+ (/org)</label>
                <input type="number" id="ds-daily-ac-2" min="0" step="1000" value="${ds.dailyAcNextDay}" required />
              </div>
            </div>
            <div class="settings-grid-3" style="margin-top:8px;">
              <div class="form-group">
                <label for="ds-monthly-kipas">Bulanan Kipas (/bulan)</label>
                <input type="number" id="ds-monthly-kipas" min="0" step="10000" value="${ds.monthlyKipasRate}" required />
              </div>
              <div class="form-group">
                <label for="ds-monthly-ac-1">Bulanan AC — 1 Orang (/bln)</label>
                <input type="number" id="ds-monthly-ac-1" min="0" step="10000" value="${ds.monthlyAcSingleRate}" required />
              </div>
              <div class="form-group">
                <label for="ds-monthly-ac-2">Bulanan AC — 2 Orang (/org/bln)</label>
                <input type="number" id="ds-monthly-ac-2" min="0" step="10000" value="${ds.monthlyAcPerPersonRate}" required />
              </div>
            </div>

            <hr class="settings-section-divider" />
            <h4 class="settings-section-title">🛋️ Fasilitas Default per Tipe Kamar</h4>
            <div class="settings-grid-2">
              <div class="form-group">
                <label for="ds-fac-kipas">Fasilitas Default Kipas</label>
                <input type="text" id="ds-fac-kipas" value="${ds.facilitiesKipas}" />
              </div>
              <div class="form-group">
                <label for="ds-fac-ac">Fasilitas Default AC</label>
                <input type="text" id="ds-fac-ac" value="${ds.facilitiesAc}" />
              </div>
            </div>

            <div style="margin-top:12px; display:flex; gap:10px; flex-wrap:wrap; justify-content:flex-end;">
              <button type="submit" class="btn btn-outline btn-sm">Simpan Tarif &amp; Fasilitas</button>
              <button type="button" id="btn-save-generate-rooms" class="btn btn-primary btn-sm">Terapkan &amp; Generate Kamar per Lantai</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🗺️ Tabel Simulasi Kamar per Lantai (Klik Kamar untuk Setting)</h2>
              <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                Klik kamar mana saja di bawah ini untuk mengatur fasilitas, tipe, dan harga khusus kamar tersebut.
              </p>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="badge badge-blue">${rooms.length} Total Kamar</span>
              <button type="button" id="btn-save-simulation" class="btn btn-primary btn-sm">💾 Simpan Simulasi ke Check-in Customer</button>
            </div>
          </div>

          ${
            rooms.length === 0
              ? '<div class="info-banner">Belum ada kamar. Atur jumlah kamar per lantai di atas lalu klik <strong>Terapkan &amp; Generate Kamar per Lantai</strong>.</div>'
              : `
                <div class="sim-table-wrap">
                  ${Array.from(floorsMap.entries()).sort((a, b) => b[0] - a[0]).map(([floor, floorRooms]) => {
                    const floorRt = floorRentalTypes[floor - 1] || 'campuran';
                    const floorRtLabel = floorRt === 'harian' ? 'Harian' : floorRt === 'bulanan' ? 'Bulanan' : 'Campuran';
                    return `
                    <div class="sim-floor-row">
                      <button type="button" class="sim-floor-badge" data-sim-floor="${floor}" title="Klik untuk setting keseluruhan Lantai ${floor}">
                        <strong>Lantai ${floor} ✏️</strong>
                        <span>${floorRooms.length} Kamar</span>
                        <span style="color:var(--ig-blue); font-weight:600;">${floorRtLabel}</span>
                      </button>
                      <div class="sim-rooms-row">
                        ${floorRooms.map((r) => {
                          const isSelected = viewState.selectedRoomId === r.id;
                          const dailyRate = r.customDailyPrice > 0
                            ? r.customDailyPrice
                            : (r.type === 'ac' ? ds.dailyAcFirstDay : ds.dailyKipasFirstDay);
                          const monthlyRate = r.customMonthlyPrice > 0
                            ? r.customMonthlyPrice
                            : (r.type === 'ac' ? ds.monthlyAcSingleRate : ds.monthlyKipasRate);
                          const facText = r.facilities || (r.type === 'ac' ? ds.facilitiesAc : ds.facilitiesKipas);
                          const rm = r.rentalMode || 'campuran';
                          const rmLabel = rm === 'harian' ? 'Harian' : rm === 'bulanan' ? 'Bulanan' : 'Harian/Bulanan';
                          const gd = r.gender || 'campur';
                          const gdLabel = gd === 'putra' ? '♂ Putra' : gd === 'putri' ? '♀ Putri' : '⚥ Campur';
                          const priceHtml =
                            rm === 'bulanan'
                              ? `${formatRupiah(monthlyRate)}<small>/bln</small>`
                              : rm === 'harian'
                                ? `${formatRupiah(dailyRate)}<small>/hr</small>`
                                : `${formatRupiah(dailyRate)}<small>/hr</small> • ${formatRupiah(monthlyRate)}<small>/bln</small>`;
                          return `
                            <button
                              type="button"
                              class="sim-tile ${r.status === 'terisi' ? 'occupied' : 'available'} ${isSelected ? 'selected' : ''}"
                              data-sim-room-id="${r.id}"
                              title="${r.number} (${r.type.toUpperCase()} • ${rmLabel}) • ${facText}"
                            >
                              <div class="sim-tile-top">
                                <span class="sim-tile-num">${r.number}</span>
                                <span class="sim-tile-type ${r.type}">${r.type.toUpperCase()}</span>
                              </div>
                              <div class="sim-tile-price">${priceHtml}</div>
                              <div class="sim-tile-sub">${r.status === 'terisi' ? '🔒 Terisi' : r.status === 'maintenance' ? '🛠️ Maint.' : `${gdLabel} • ${rmLabel}`}</div>
                            </button>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  `;
                  }).join('')}
                </div>
              `
          }

          ${
            selectedRoom
              ? `
                <div class="modal-backdrop" id="room-editor-backdrop">
                  <div class="modal-dialog" role="dialog" aria-modal="true" aria-label="Setting Kamar ${selectedRoom.number}">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
                      <h3 style="margin:0; font-size:17px;">✏️ Setting Kamar ${selectedRoom.number} (Lantai ${selectedRoom.floor})</h3>
                      <button type="button" id="btn-close-room-editor" class="btn btn-outline btn-sm">✕ Tutup</button>
                    </div>
                    <form id="form-edit-sim-room" class="settings-compact-form">
                      <div class="settings-grid-4">
                        <div class="form-group">
                          <label for="er-type">Tipe Kamar</label>
                          <select id="er-type">
                            <option value="ac" ${selectedRoom.type === 'ac' ? 'selected' : ''}>AC</option>
                            <option value="kipas" ${selectedRoom.type === 'kipas' ? 'selected' : ''}>Kipas</option>
                          </select>
                        </div>
                        <div class="form-group">
                          <label for="er-status">Status Kamar</label>
                          <select id="er-status" ${selectedRoom.status === 'terisi' ? 'disabled' : ''}>
                            <option value="tersedia" ${selectedRoom.status === 'tersedia' ? 'selected' : ''}>Tersedia</option>
                            <option value="maintenance" ${selectedRoom.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
                            ${selectedRoom.status === 'terisi' ? '<option value="terisi" selected>Terisi</option>' : ''}
                          </select>
                        </div>
                        <div class="form-group">
                          <label for="er-rental-mode">Tipe Sewa</label>
                          <select id="er-rental-mode">
                            <option value="harian" ${selectedRoom.rentalMode === 'harian' ? 'selected' : ''}>Khusus Harian</option>
                            <option value="bulanan" ${selectedRoom.rentalMode === 'bulanan' ? 'selected' : ''}>Khusus Bulanan</option>
                            <option value="campuran" ${!selectedRoom.rentalMode || selectedRoom.rentalMode === 'campuran' ? 'selected' : ''}>Harian &amp; Bulanan</option>
                          </select>
                        </div>
                        <div class="form-group">
                          <label for="er-gender">Jenis Kelamin</label>
                          <select id="er-gender">
                            <option value="campur" ${!selectedRoom.gender || selectedRoom.gender === 'campur' ? 'selected' : ''}>Campur (Putra / Putri)</option>
                            <option value="putra" ${selectedRoom.gender === 'putra' ? 'selected' : ''}>Khusus Putra</option>
                            <option value="putri" ${selectedRoom.gender === 'putri' ? 'selected' : ''}>Khusus Putri</option>
                          </select>
                        </div>
                      </div>
                      <div class="settings-grid-3" style="margin-top:8px;">
                        <div class="form-group">
                          <label for="er-daily">Harian Khusus Hr-1</label>
                          <input type="number" id="er-daily" min="0" step="1000" value="${selectedRoom.customDailyPrice || ''}" placeholder="Default: ${formatRupiah(selectedRoom.type === 'ac' ? ds.dailyAcFirstDay : ds.dailyKipasFirstDay)}" />
                        </div>
                        <div class="form-group">
                          <label for="er-daily-next">Harian Khusus Hr-2+</label>
                          <input type="number" id="er-daily-next" min="0" step="1000" value="${selectedRoom.customDailyNextPrice || ''}" placeholder="Default: ${formatRupiah(selectedRoom.type === 'ac' ? ds.dailyAcNextDay : ds.dailyKipasNextDay)}" />
                        </div>
                        <div class="form-group">
                          <label for="er-monthly">Bulanan Khusus (/bln)</label>
                          <input type="number" id="er-monthly" min="0" step="10000" value="${selectedRoom.customMonthlyPrice || ''}" placeholder="Default: ${formatRupiah(selectedRoom.type === 'ac' ? ds.monthlyAcSingleRate : ds.monthlyKipasRate)}" />
                        </div>
                      </div>
                      <div class="form-group" style="margin-top:8px;">
                        <label for="er-facilities">Fasilitas di Dalam Kamar (Pisahkan dengan koma)</label>
                        <input type="text" id="er-facilities" value="${selectedRoom.facilities || (selectedRoom.type === 'ac' ? ds.facilitiesAc : ds.facilitiesKipas)}" />
                      </div>
                      <div style="margin-top:12px; display:flex; gap:8px; justify-content:flex-end;">
                        <button type="button" id="btn-cancel-room-editor" class="btn btn-outline btn-sm">Batal</button>
                        <button type="submit" class="btn btn-primary btn-sm">💾 Simpan Kamar ${selectedRoom.number}</button>
                      </div>
                    </form>
                  </div>
                </div>
              `
              : ''
          }

          ${
            viewState.selectedFloor
              ? `
                <div class="modal-backdrop" id="floor-editor-backdrop">
                  <div class="modal-dialog" role="dialog" aria-modal="true" aria-label="Setting Keseluruhan Lantai ${viewState.selectedFloor}">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
                      <h3 style="margin:0; font-size:17px;">🏢 Setting Keseluruhan Lantai ${viewState.selectedFloor}</h3>
                      <button type="button" id="btn-close-floor-editor" class="btn btn-outline btn-sm">✕ Tutup</button>
                    </div>
                    <p style="margin:0 0 12px; font-size:12.5px; color:var(--muted);">
                      Pengaturan di bawah ini akan diterapkan ke <strong>semua kamar di Lantai ${viewState.selectedFloor}</strong>.
                    </p>
                    <form id="form-edit-sim-floor" class="settings-compact-form">
                      <div class="settings-grid-4">
                        <div class="form-group">
                          <label for="ef-type">Tipe Kamar</label>
                          <select id="ef-type">
                            <option value="">-- Tetap --</option>
                            <option value="ac">Semua AC</option>
                            <option value="kipas">Semua Kipas</option>
                          </select>
                        </div>
                        <div class="form-group">
                          <label for="ef-rental-mode">Tipe Sewa Lantai</label>
                          <select id="ef-rental-mode">
                            <option value="">-- Tetap --</option>
                            <option value="harian" ${(floorRentalTypes[viewState.selectedFloor - 1] || '') === 'harian' ? 'selected' : ''}>Khusus Harian</option>
                            <option value="bulanan" ${(floorRentalTypes[viewState.selectedFloor - 1] || '') === 'bulanan' ? 'selected' : ''}>Khusus Bulanan</option>
                            <option value="campuran" ${(floorRentalTypes[viewState.selectedFloor - 1] || '') === 'campuran' ? 'selected' : ''}>Harian &amp; Bulanan</option>
                          </select>
                        </div>
                        <div class="form-group">
                          <label for="ef-gender">Jenis Kelamin</label>
                          <select id="ef-gender">
                            <option value="">-- Tetap --</option>
                            <option value="campur">Campur</option>
                            <option value="putra">Putra</option>
                            <option value="putri">Putri</option>
                          </select>
                        </div>
                        <div class="form-group">
                          <label for="ef-status">Status Kosong</label>
                          <select id="ef-status">
                            <option value="">-- Tetap --</option>
                            <option value="tersedia">Tersedia</option>
                            <option value="maintenance">Maintenance</option>
                          </select>
                        </div>
                      </div>
                      <div class="settings-grid-3" style="margin-top:8px;">
                        <div class="form-group">
                          <label for="ef-daily">Harian Khusus Hr-1</label>
                          <input type="number" id="ef-daily" min="0" step="1000" placeholder="Kosong = tetap" />
                        </div>
                        <div class="form-group">
                          <label for="ef-daily-next">Harian Khusus Hr-2+</label>
                          <input type="number" id="ef-daily-next" min="0" step="1000" placeholder="Kosong = tetap" />
                        </div>
                        <div class="form-group">
                          <label for="ef-monthly">Bulanan Khusus (/bln)</label>
                          <input type="number" id="ef-monthly" min="0" step="10000" placeholder="Kosong = tetap" />
                        </div>
                      </div>
                      <div class="form-group" style="margin-top:8px;">
                        <label for="ef-facilities">Fasilitas untuk Semua Kamar Lantai ${viewState.selectedFloor} (Opsional)</label>
                        <input type="text" id="ef-facilities" placeholder="Kosongkan jika tidak ingin mengubah fasilitas tiap kamar" />
                      </div>
                      <div style="margin-top:12px; display:flex; gap:8px; justify-content:flex-end;">
                        <button type="button" id="btn-cancel-floor-editor" class="btn btn-outline btn-sm">Batal</button>
                        <button type="submit" class="btn btn-primary btn-sm">💾 Terapkan ke Lantai ${viewState.selectedFloor}</button>
                      </div>
                    </form>
                  </div>
                </div>
              `
              : ''
          }
        </div>
      ` : ''}

      ${viewState.tab === 'homepage' ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🏡 Setting Teks &amp; Konten Home Page</h2>
              <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                Ubah seluruh teks promosi, testimoni, alamat, dan copyright yang tampil pada Home Page tanpa perlu mengubah kode.
              </p>
            </div>
          </div>

          <form id="form-home-content" class="settings-compact-form">
            <h4 class="settings-section-title">✨ Bagian Hero (Atas)</h4>
            <div class="settings-grid-3">
              <div class="form-group">
                <label for="hc-dorm-name">Nama Apartemen (Highlight)</label>
                <input type="text" id="hc-dorm-name" value="${ds.dormName}" required />
              </div>
              <div class="form-group">
                <label for="hc-hero-pill">Badge / Tagline Atas</label>
                <input type="text" id="hc-hero-pill" value="${hc.heroPill || 'Cozy Smart Living • Harian & Bulanan'}" required />
              </div>
              <div class="form-group">
                <label for="hc-hero-title">Judul Hero (Awal)</label>
                <input type="text" id="hc-hero-title" value="${hc.heroTitlePrefix || 'Istirahat Lebih Tenang & Hangat di'}" required />
              </div>
            </div>
            <div class="settings-grid-4" style="margin-top:8px;">
              <div class="form-group">
                <label for="hc-hero-btn1">Teks Tombol Utama</label>
                <input type="text" id="hc-hero-btn1" value="${hc.heroPrimaryBtn || 'Booking Sekarang'}" required />
              </div>
              <div class="form-group">
                <label for="hc-hero-btn2">Teks Tombol Sekunder</label>
                <input type="text" id="hc-hero-btn2" value="${hc.heroSecondaryBtn || 'Sewa Bulanan'}" required />
              </div>
              <div class="form-group" style="grid-column: span 2;">
                <label for="hc-hero-desc">Deskripsi Hero</label>
                <input type="text" id="hc-hero-desc" value="${hc.heroDesc || 'Hunian bergaya Japandi yang bersih, tenang, dan nyaman untuk mahasiswa maupun profesional. Pilih kamar langsung dari denah lantai, bayar praktis via QRIS, dan masuk dengan PIN Smart Door.'}" />
              </div>
            </div>

            <hr class="settings-section-divider" />
            <h4 class="settings-section-title">📸 Bagian Galeri Suasana</h4>
            <div class="settings-grid-3">
              <div class="form-group">
                <label for="hc-gal-tag">Tag Galeri</label>
                <input type="text" id="hc-gal-tag" value="${hc.galleryTag || 'SUASANA HUNIAN'}" />
              </div>
              <div class="form-group">
                <label for="hc-gal-title">Judul Galeri</label>
                <input type="text" id="hc-gal-title" value="${hc.galleryTitle || 'Hangat, Bersih & Nyaman Seperti di Rumah'}" />
              </div>
              <div class="form-group">
                <label for="hc-gal-desc">Subjudul Galeri</label>
                <input type="text" id="hc-gal-desc" value="${hc.galleryDesc || 'Dirancang khusus agar Anda bisa beristirahat dengan tenang sekaligus tetap produktif setiap hari.'}" />
              </div>
              <div class="form-group">
                <label for="hc-g1-title">Judul Kartu 1</label>
                <input type="text" id="hc-g1-title" value="${hc.gallery1Title || 'Kamar Studio Minimalis'}" />
              </div>
              <div class="form-group" style="grid-column: span 2;">
                <label for="hc-g1-desc">Deskripsi Kartu 1</label>
                <input type="text" id="hc-g1-desc" value="${hc.gallery1Desc || 'Pencahayaan hangat, meja belajar kayu, dan suasana tenang untuk fokus & istirahat.'}" />
              </div>
              <div class="form-group">
                <label for="hc-g2-title">Judul Kartu 2</label>
                <input type="text" id="hc-g2-title" value="${hc.gallery2Title || 'Kamar Executive'}" />
              </div>
              <div class="form-group" style="grid-column: span 2;">
                <label for="hc-g2-desc">Deskripsi Kartu 2</label>
                <input type="text" id="hc-g2-desc" value="${hc.gallery2Desc || 'Sejuk sepanjang hari dengan kasur nyaman, lemari luas, dan fasilitas kamar mandi dalam.'}" />
              </div>
              <div class="form-group">
                <label for="hc-g3-title">Judul Kartu 3</label>
                <input type="text" id="hc-g3-title" value="${hc.gallery3Title || 'Ruang Belajar & Lounge'}" />
              </div>
              <div class="form-group" style="grid-column: span 2;">
                <label for="hc-g3-desc">Deskripsi Kartu 3</label>
                <input type="text" id="hc-g3-desc" value="${hc.gallery3Desc || 'Area komunal yang hangat dengan pencahayaan alami dan Wi-Fi cepat untuk belajar bersama.'}" />
              </div>
            </div>

            <hr class="settings-section-divider" />
            <h4 class="settings-section-title">💬 Bagian Testimoni Penghuni</h4>
            <div class="settings-grid-3" style="margin-bottom:10px;">
              <div class="form-group">
                <label for="hc-test-tag">Tag Testimoni</label>
                <input type="text" id="hc-test-tag" value="${hc.testimonialTag || 'TESTIMONI PENGHUNI'}" />
              </div>
              <div class="form-group">
                <label for="hc-test-title">Judul Testimoni</label>
                <input type="text" id="hc-test-title" value="${hc.testimonialTitle || `Cerita Nyaman Penghuni ${ds.dormName}`}" />
              </div>
              <div class="form-group">
                <label for="hc-test-desc">Subjudul Testimoni</label>
                <input type="text" id="hc-test-desc" value="${hc.testimonialDesc || 'Pengalaman langsung mahasiswa, pemagang, dan profesional yang tinggal bersama kami.'}" />
              </div>
            </div>
            <div class="grid-3">
              ${testimonials.map((t, i) => `
                <div style="background:#fafafa; border:1px solid var(--border-light); padding:10px; border-radius:10px; display:flex; flex-direction:column; gap:6px;">
                  <strong style="font-size:11.5px; color:var(--muted);">Testimoni ${i + 1}</strong>
                  <div class="settings-grid-2" style="gap:6px;">
                    <input type="text" class="hc-t-name" data-idx="${i}" value="${t.name}" placeholder="Nama" required style="padding:6px 8px; font-size:12.5px; border:1px solid var(--border); border-radius:7px;" />
                    <input type="text" class="hc-t-role" data-idx="${i}" value="${t.role}" placeholder="Kategori" required style="padding:6px 8px; font-size:12.5px; border:1px solid var(--border); border-radius:7px;" />
                  </div>
                  <textarea class="hc-t-quote" data-idx="${i}" rows="2" placeholder="Kutipan testimoni..." style="padding:6px 8px; font-size:12.5px; border:1px solid var(--border); border-radius:7px; font-family:inherit;">${t.quote}</textarea>
                </div>
              `).join('')}
            </div>

            <hr class="settings-section-divider" />
            <h4 class="settings-section-title">🏷️ Tipe Kamar, Kerjasama, Alamat &amp; Copyright</h4>
            <div class="settings-grid-4">
              <div class="form-group">
                <label for="hc-rt-tag">Tag Tipe Kamar</label>
                <input type="text" id="hc-rt-tag" value="${hc.roomTypesTag || 'TIPE KAMAR & TARIF'}" />
              </div>
              <div class="form-group">
                <label for="hc-rt-title">Judul Tipe Kamar</label>
                <input type="text" id="hc-rt-title" value="${hc.roomTypesTitle || 'Pilihan Kamar Nyaman Sesuai Kebutuhan'}" />
              </div>
              <div class="form-group" style="grid-column: span 2;">
                <label for="hc-rt-desc">Subjudul Tipe Kamar</label>
                <input type="text" id="hc-rt-desc" value="${hc.roomTypesDesc || 'Tarif resmi terhubung langsung dengan pengaturan pengelola untuk hunian harian maupun bulanan.'}" />
              </div>
              <div class="form-group">
                <label for="hc-kipas-title">Nama Kartu Kipas</label>
                <input type="text" id="hc-kipas-title" value="${hc.kipasTitle || 'Kamar Kipas'}" />
              </div>
              <div class="form-group">
                <label for="hc-kipas-badge">Badge Kartu Kipas</label>
                <input type="text" id="hc-kipas-badge" value="${hc.kipasBadge || 'Ekonomis'}" />
              </div>
              <div class="form-group">
                <label for="hc-ac-title">Nama Kartu AC</label>
                <input type="text" id="hc-ac-title" value="${hc.acTitle || 'Kamar AC'}" />
              </div>
              <div class="form-group">
                <label for="hc-ac-badge">Badge Kartu AC</label>
                <input type="text" id="hc-ac-badge" value="${hc.acBadge || 'Favorit'}" />
              </div>
              <div class="form-group">
                <label for="hc-pt-tag">Tag Kerjasama</label>
                <input type="text" id="hc-pt-tag" value="${hc.partnersTag || 'KERJASAMA & MITRA'}" />
              </div>
              <div class="form-group">
                <label for="hc-pt-title">Judul Kerjasama</label>
                <input type="text" id="hc-pt-title" value="${hc.partnersTitle || 'Didukung oleh Mitra Institusi & Perusahaan'}" />
              </div>
              <div class="form-group">
                <label for="hc-address">Alamat Lengkap Asrama</label>
                <input type="text" id="hc-address" value="${ds.address || 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis'}" required />
              </div>
              <div class="form-group">
                <label for="hc-copyright">Teks Copyright (Footer)</label>
                <input type="text" id="hc-copyright" value="${hc.copyrightText || 'UBM & Bisnis Digital Takumi. All rights reserved.'}" required />
              </div>
            </div>

            <div style="margin-top:12px; display:flex; justify-content:flex-end;">
              <button type="submit" class="btn btn-primary btn-sm">💾 Simpan Semua Teks Home Page</button>
            </div>
          </form>
        </div>

        <div class="card" style="margin-bottom:20px;">
          <div class="card-header">
            <div>
              <h2 class="card-title">🏷️ Logo Aplikasi &amp; Icon Tab Browser (Favicon)</h2>
              <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                Upload logo (PNG/SVG/JPG) yang tampil di header aplikasi, halaman login, footer, dan icon tab browser. Tersimpan di Supabase.
              </p>
            </div>
          </div>

          <form id="form-app-logo" class="settings-compact-form">
            <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
              <img id="preview-app-logo" src="${ds.logoUrl || '/images/logo-takumi.svg'}" alt="Preview Logo Aplikasi" style="width:56px; height:56px; object-fit:contain; border-radius:12px; border:1px solid var(--border); background:#fff; padding:5px;" />
              <div class="form-group" style="flex:1; min-width:220px; margin-bottom:0;">
                <label for="img-upload-app-logo">Pilih File Logo (disarankan persegi, PNG/SVG)</label>
                <input type="file" id="img-upload-app-logo" accept="image/*" />
                <input type="hidden" id="val-app-logo" value="${ds.logoUrl || '/images/logo-takumi.svg'}" />
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-self:flex-end;">
                <button type="button" id="btn-reset-app-logo" class="btn btn-outline btn-sm" style="height:34px;">Reset Default</button>
                <button type="submit" class="btn btn-primary btn-sm" style="height:34px;">💾 Simpan Logo</button>
              </div>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🖼️ Gambar Galeri Hunian (Tersimpan di Supabase)</h2>
              <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                Upload foto untuk <strong>Kamar Studio</strong>, <strong>Kamar Executive</strong>, dan <strong>Ruang Belajar</strong> yang ditampilkan pada Home Page.
              </p>
            </div>
          </div>

          <form id="form-home-images">
            <div class="grid-3">
              <div class="form-group" style="background:#fafafa; border:1px solid var(--border-light); padding:12px; border-radius:12px;">
                <label for="img-upload-hero">1. Kamar Studio</label>
                <img id="preview-hero-img" src="${ds.heroImageUrl || '/images/hero-apartment.jpg'}" alt="Preview Kamar Studio" style="width:100%; height:140px; object-fit:cover; border-radius:10px; border:1px solid var(--border);" />
                <input type="file" id="img-upload-hero" accept="image/*" />
                <input type="hidden" id="val-hero-img" value="${ds.heroImageUrl || '/images/hero-apartment.jpg'}" />
              </div>

              <div class="form-group" style="background:#fafafa; border:1px solid var(--border-light); padding:12px; border-radius:12px;">
                <label for="img-upload-room">2. Kamar Executive</label>
                <img id="preview-room-img" src="${ds.galleryRoomImageUrl || '/images/room-ac.jpg'}" alt="Preview Kamar Executive" style="width:100%; height:140px; object-fit:cover; border-radius:10px; border:1px solid var(--border);" />
                <input type="file" id="img-upload-room" accept="image/*" />
                <input type="hidden" id="val-room-img" value="${ds.galleryRoomImageUrl || '/images/room-ac.jpg'}" />
              </div>

              <div class="form-group" style="background:#fafafa; border:1px solid var(--border-light); padding:12px; border-radius:12px;">
                <label for="img-upload-lounge">3. Ruang Belajar</label>
                <img id="preview-lounge-img" src="${ds.galleryLoungeImageUrl || '/images/lounge-study.jpg'}" alt="Preview Ruang Belajar" style="width:100%; height:140px; object-fit:cover; border-radius:10px; border:1px solid var(--border);" />
                <input type="file" id="img-upload-lounge" accept="image/*" />
                <input type="hidden" id="val-lounge-img" value="${ds.galleryLoungeImageUrl || '/images/lounge-study.jpg'}" />
              </div>
            </div>

            <div style="margin-top:14px; display:flex; gap:10px; flex-wrap:wrap; justify-content:flex-end;">
              <button type="button" id="btn-reset-home-images" class="btn btn-outline">Reset ke Gambar Default</button>
              <button type="submit" class="btn btn-primary">💾 Simpan Gambar Galeri</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🤝 Partner &amp; Kerjasama (Logo Perusahaan)</h2>
              <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                Tambahkan nama dan logo perusahaan mitra untuk ditampilkan pada bagian Kerjasama di Home Page.
              </p>
            </div>
            <span class="badge badge-blue">${(ds.partners || []).length} Mitra</span>
          </div>

          <form id="form-add-partner" class="settings-compact-form" style="margin-bottom:14px;">
            <div class="settings-grid-3" style="align-items:end;">
              <div class="form-group">
                <label for="partner-name">Nama Perusahaan / Institusi</label>
                <input type="text" id="partner-name" placeholder="Contoh: PT Minori Group / UBM" required />
              </div>
              <div class="form-group">
                <label for="partner-logo-file">Upload Logo Perusahaan (PNG / JPG)</label>
                <input type="file" id="partner-logo-file" accept="image/*" required />
              </div>
              <div>
                <button type="submit" class="btn btn-primary btn-sm" style="width:100%; height:34px;">+ Tambah Partner &amp; Simpan</button>
              </div>
            </div>
          </form>

          ${
            (ds.partners || []).length
              ? `
                <div class="partners-grid">
                  ${(ds.partners || []).map((pt) => `
                    <div class="partner-item" style="flex-direction:column; gap:8px;">
                      <img src="${pt.logoUrl}" alt="${pt.name}" style="max-height:46px; max-width:140px; object-fit:contain;" />
                      <strong style="font-size:12.5px;">${pt.name}</strong>
                      <button type="button" class="btn btn-danger btn-sm btn-delete-partner" data-id="${pt.id}">Hapus</button>
                    </div>
                  `).join('')}
                </div>
              `
              : '<p style="color:var(--muted); font-size:13px; margin:0;">Belum ada logo perusahaan yang ditambahkan.</p>'
          }
        </div>
      ` : ''}

      ${viewState.tab === 'roles' ? `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">⚙️ Pengaturan Akun &amp; Role Pengguna</h2>
              <p style="margin:4px 0 0; font-size:13px; color:var(--muted);">
                ${
                  isSuperAdmin
                    ? 'Sebagai <strong>Super Admin</strong>, Anda dapat mengubah role akun <strong>Customer</strong>, <strong>Admin</strong>, <strong>Finance</strong>, atau <strong>OB</strong>.'
                    : 'Sebagai <strong>Admin</strong>, Anda dapat mengatur role <strong>OB</strong> atau <strong>Customer</strong> (tidak dapat mengubah Super Admin / Admin / Finance).'
                }
              </p>
            </div>
          </div>

          ${
            loadError
              ? `<div class="info-banner" style="background:var(--red-bg); border-color:#fecaca; color:var(--red);">${loadError}</div>`
              : profiles.length
                ? `
                  <div class="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Akun Terdaftar</th>
                          <th>Email</th>
                          <th>Terdaftar</th>
                          <th>Role Saat Ini</th>
                          <th>Tentukan Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${profiles
                          .map((p) => {
                            const isTargetSuperAdmin =
                              p.role === 'super_admin' ||
                              String(p.email || '').trim().toLowerCase() === 'jaleputra69@gmail.com';
                            const badgeClass = isTargetSuperAdmin
                              ? 'badge-blue'
                              : p.role === 'admin'
                                ? 'badge-teal'
                                : p.role === 'finance'
                                  ? 'badge-green'
                                  : p.role === 'ob'
                                    ? 'badge-yellow'
                                    : 'badge-gray';
                            const roleText = isTargetSuperAdmin
                              ? 'SUPER ADMIN'
                              : p.role === 'admin'
                                ? 'ADMIN'
                                : p.role === 'finance'
                                  ? 'FINANCE'
                                  : p.role === 'ob'
                                    ? 'OB'
                                    : 'CUSTOMER';
                            const canEditTarget =
                              !isTargetSuperAdmin && (isSuperAdmin || !['admin', 'finance'].includes(p.role));
                            const registeredAt = p.createdAt
                              ? new Date(p.createdAt).toLocaleDateString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : '-';
                            return `
                              <tr>
                                <td>
                                  <strong>${p.fullName || '-'}</strong>
                                  ${p.id === user.id ? '<span class="badge badge-gray" style="margin-left:4px;">Anda</span>' : ''}
                                </td>
                                <td>${p.email}</td>
                                <td style="color:var(--muted); font-size:12.5px;">${registeredAt}</td>
                                <td><span class="badge ${badgeClass}">${roleText}</span></td>
                                <td>
                                  ${
                                    isTargetSuperAdmin
                                      ? '<span style="font-size:12px; color:var(--muted);">Super Admin (Tetap)</span>'
                                      : canEditTarget
                                        ? `
                                          <div style="display:flex; align-items:center; gap:6px;">
                                            <select class="role-assign-select" data-id="${p.id}" style="padding:6px 8px; border:1px solid var(--border); border-radius:8px; background:#fafafa;">
                                              <option value="customer" ${p.role === 'customer' ? 'selected' : ''}>Customer</option>
                                              ${isSuperAdmin ? `<option value="admin" ${p.role === 'admin' ? 'selected' : ''}>Admin</option>` : ''}
                                              ${isSuperAdmin ? `<option value="finance" ${p.role === 'finance' ? 'selected' : ''}>Finance</option>` : ''}
                                              <option value="ob" ${p.role === 'ob' ? 'selected' : ''}>OB</option>
                                            </select>
                                            <button class="btn btn-primary btn-sm btn-save-role" data-id="${p.id}">Simpan</button>
                                          </div>
                                        `
                                        : '<span style="font-size:12px; color:var(--muted);">Hanya Super Admin</span>'
                                  }
                                </td>
                              </tr>
                            `;
                          })
                          .join('')}
                      </tbody>
                    </table>
                  </div>
                `
                : '<p style="color:var(--muted); font-size:13.5px;">Belum ada akun yang terdaftar di database.</p>'
          }
        </div>
      ` : ''}
    </div>
  `;

  container.querySelectorAll('.settings-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.tab = btn.dataset.stab;
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    });
  });

  container.querySelector('#btn-home-portal')?.addEventListener('click', () => {
    if (typeof onBack === 'function') onBack();
  });

  container.querySelector('#btn-refresh-roles')?.addEventListener('click', () => {
    renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
  });

  container.querySelector('#ds-floors')?.addEventListener('change', (e) => {
    const nextCount = Math.max(1, Math.min(20, Number(e.target.value) || 1));
    const grid = container.querySelector('#floor-counts-grid');
    if (!grid) return;
    const existingVals = Array.from(grid.querySelectorAll('.floor-count-input')).map((inp) => Number(inp.value) || 6);
    const existingModes = Array.from(grid.querySelectorAll('.floor-rental-select')).map((sel) => sel.value);
    const nextCounts = Array.from({ length: nextCount }, (_, idx) => existingVals[idx] || 6);
    const nextModes = Array.from({ length: nextCount }, (_, idx) => existingModes[idx] || (idx === 0 ? 'harian' : 'bulanan'));
    grid.innerHTML = renderFloorChipsHtml(nextCounts, nextModes);
  });

  container.querySelectorAll('.btn-save-role').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetId = btn.dataset.id;
      const select = container.querySelector(`.role-assign-select[data-id="${targetId}"]`);
      const nextRole = select?.value;
      if (!nextRole) return;

      btn.disabled = true;
      try {
        const res = await api.updateUserRole(targetId, user.id, nextRole);
        showToast(`Role ${res.profile.email} disimpan sebagai ${nextRole.toUpperCase()} di database.`, 'success');
        if (targetId === user.id && typeof onSelfRoleChanged === 'function') {
          onSelfRoleChanged(res.profile);
        } else {
          renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
        }
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
      }
    });
  });

  const collectDormPayload = (generateRooms) => {
    const counts = Array.from(container.querySelectorAll('.floor-count-input')).map(
      (inp) => Math.max(1, Number(inp.value) || 1),
    );
    const rentalTypes = Array.from(container.querySelectorAll('.floor-rental-select')).map(
      (sel) => sel.value || 'campuran',
    );
    return {
      qrisMerchantName: container.querySelector('#ds-qris-merchant').value.trim(),
      qrisImageUrl: container.querySelector('#val-qris-img')?.value || '',
      floorsCount: counts.length || Number(container.querySelector('#ds-floors').value),
      floorCounts: counts,
      floorRentalTypes: rentalTypes,
      roomTypeMode: container.querySelector('#ds-room-mode').value,
      dailyKipasFirstDay: Number(container.querySelector('#ds-daily-kipas-1').value),
      dailyKipasNextDay: Number(container.querySelector('#ds-daily-kipas-2').value),
      dailyAcFirstDay: Number(container.querySelector('#ds-daily-ac-1').value),
      dailyAcNextDay: Number(container.querySelector('#ds-daily-ac-2').value),
      monthlyKipasRate: Number(container.querySelector('#ds-monthly-kipas').value),
      monthlyAcSingleRate: Number(container.querySelector('#ds-monthly-ac-1').value),
      monthlyAcPerPersonRate: Number(container.querySelector('#ds-monthly-ac-2').value),
      facilitiesKipas: container.querySelector('#ds-fac-kipas').value.trim(),
      facilitiesAc: container.querySelector('#ds-fac-ac').value.trim(),
      generateRooms,
    };
  };

  container.querySelector('#ds-qris-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 640, 0.9);
      const preview = container.querySelector('#preview-qris-img');
      if (preview) {
        preview.src = dataUrl;
        preview.classList.remove('hidden');
      }
      const hidden = container.querySelector('#val-qris-img');
      if (hidden) hidden.value = dataUrl;
      const txt = container.querySelector('#qris-status-text');
      if (txt) txt.textContent = 'Gambar QRIS siap disimpan';
      showToast('Gambar QRIS siap. Klik "Simpan Tarif & Fasilitas" untuk menyimpan.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#btn-clear-qris')?.addEventListener('click', () => {
    const hidden = container.querySelector('#val-qris-img');
    if (hidden) hidden.value = '';
    const preview = container.querySelector('#preview-qris-img');
    if (preview) {
      preview.src = '';
      preview.classList.add('hidden');
    }
    const txt = container.querySelector('#qris-status-text');
    if (txt) txt.textContent = 'QRIS dihapus (akan memakai QR otomatis saat disimpan)';
  });

  container.querySelector('#form-dorm-settings')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.saveDormSettings(collectDormPayload(false));
      showToast('Pengaturan tarif & fasilitas disimpan ke Supabase.', 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#btn-save-generate-rooms')?.addEventListener('click', async () => {
    try {
      const res = await api.saveDormSettings(collectDormPayload(true));
      showToast(`Simulasi lantai diterapkan! Total ${res.totalRooms} kamar (${res.generatedCount} baru dibuat).`, 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#btn-save-simulation')?.addEventListener('click', async () => {
    try {
      const res = await api.saveDormSettings(collectDormPayload(false));
      showToast(`Setting simulasi kamar (${res.totalRooms} kamar) berhasil disimpan & langsung aktif di halaman Booking Customer.`, 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#form-home-content')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const updatedTestimonials = Array.from(container.querySelectorAll('.hc-t-name')).map((el, idx) => ({
      name: el.value.trim(),
      role: container.querySelector(`.hc-t-role[data-idx="${idx}"]`)?.value.trim() || 'Penghuni',
      quote: container.querySelector(`.hc-t-quote[data-idx="${idx}"]`)?.value.trim() || '',
    }));

    try {
      await api.saveDormSettings({
        dormName: container.querySelector('#hc-dorm-name').value.trim(),
        address: container.querySelector('#hc-address').value.trim(),
        homeContent: {
          heroPill: container.querySelector('#hc-hero-pill').value.trim(),
          heroTitlePrefix: container.querySelector('#hc-hero-title').value.trim(),
          heroDesc: container.querySelector('#hc-hero-desc').value.trim(),
          heroPrimaryBtn: container.querySelector('#hc-hero-btn1').value.trim(),
          heroSecondaryBtn: container.querySelector('#hc-hero-btn2').value.trim(),
          galleryTag: container.querySelector('#hc-gal-tag').value.trim(),
          galleryTitle: container.querySelector('#hc-gal-title').value.trim(),
          galleryDesc: container.querySelector('#hc-gal-desc').value.trim(),
          gallery1Title: container.querySelector('#hc-g1-title').value.trim(),
          gallery1Desc: container.querySelector('#hc-g1-desc').value.trim(),
          gallery2Title: container.querySelector('#hc-g2-title').value.trim(),
          gallery2Desc: container.querySelector('#hc-g2-desc').value.trim(),
          gallery3Title: container.querySelector('#hc-g3-title').value.trim(),
          gallery3Desc: container.querySelector('#hc-g3-desc').value.trim(),
          testimonialTag: container.querySelector('#hc-test-tag').value.trim(),
          testimonialTitle: container.querySelector('#hc-test-title').value.trim(),
          testimonialDesc: container.querySelector('#hc-test-desc').value.trim(),
          testimonials: updatedTestimonials,
          roomTypesTag: container.querySelector('#hc-rt-tag').value.trim(),
          roomTypesTitle: container.querySelector('#hc-rt-title').value.trim(),
          roomTypesDesc: container.querySelector('#hc-rt-desc').value.trim(),
          kipasTitle: container.querySelector('#hc-kipas-title').value.trim(),
          kipasBadge: container.querySelector('#hc-kipas-badge').value.trim(),
          acTitle: container.querySelector('#hc-ac-title').value.trim(),
          acBadge: container.querySelector('#hc-ac-badge').value.trim(),
          partnersTag: container.querySelector('#hc-pt-tag').value.trim(),
          partnersTitle: container.querySelector('#hc-pt-title').value.trim(),
          copyrightText: container.querySelector('#hc-copyright').value.trim(),
        },
      });
      showToast('Semua teks Home Page berhasil disimpan ke Supabase!', 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  const bindImageUploader = (inputId, previewId, hiddenId) => {
    container.querySelector(inputId)?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageToDataUrl(file);
        container.querySelector(previewId).src = dataUrl;
        container.querySelector(hiddenId).value = dataUrl;
        showToast('Gambar siap disimpan. Klik "Simpan Gambar Galeri".', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  };

  container.querySelector('#img-upload-app-logo')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressLogoToDataUrl(file, 256);
      container.querySelector('#preview-app-logo').src = dataUrl;
      container.querySelector('#val-app-logo').value = dataUrl;
      showToast('Logo siap disimpan. Klik "Simpan Logo".', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#btn-reset-app-logo')?.addEventListener('click', async () => {
    try {
      const defaultLogo = '/images/logo-takumi.svg';
      await api.saveDormSettings({ logoUrl: defaultLogo });
      if (typeof onLogoUpdated === 'function') onLogoUpdated(defaultLogo);
      showToast('Logo aplikasi dikembalikan ke default.', 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged, onLogoUpdated });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#form-app-logo')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const logoUrl = container.querySelector('#val-app-logo')?.value || '/images/logo-takumi.svg';
      await api.saveDormSettings({ logoUrl });
      if (typeof onLogoUpdated === 'function') onLogoUpdated(logoUrl);
      showToast('Logo aplikasi & icon tab browser berhasil disimpan ke Supabase!', 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged, onLogoUpdated });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  bindImageUploader('#img-upload-hero', '#preview-hero-img', '#val-hero-img');
  bindImageUploader('#img-upload-room', '#preview-room-img', '#val-room-img');
  bindImageUploader('#img-upload-lounge', '#preview-lounge-img', '#val-lounge-img');

  container.querySelector('#btn-reset-home-images')?.addEventListener('click', async () => {
    try {
      await api.saveDormSettings({
        heroImageUrl: '/images/hero-apartment.jpg',
        galleryRoomImageUrl: '/images/room-ac.jpg',
        galleryLoungeImageUrl: '/images/lounge-study.jpg',
      });
      showToast('Gambar Galeri dikembalikan ke default.', 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#form-home-images')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.saveDormSettings({
        heroImageUrl: container.querySelector('#val-hero-img').value,
        galleryRoomImageUrl: container.querySelector('#val-room-img').value,
        galleryLoungeImageUrl: container.querySelector('#val-lounge-img').value,
      });
      showToast('Gambar Galeri berhasil disimpan ke Supabase!', 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#form-add-partner')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = container.querySelector('#partner-name').value.trim();
    const file = container.querySelector('#partner-logo-file').files?.[0];
    if (!name || !file) return;
    try {
      const logoUrl = await compressImageToDataUrl(file, 480, 0.88);
      const nextPartners = [
        ...(Array.isArray(ds.partners) ? ds.partners : []),
        { id: `PTN-${Date.now().toString().slice(-6)}`, name, logoUrl },
      ];
      await api.saveDormSettings({ partners: nextPartners });
      showToast(`Mitra "${name}" berhasil disimpan & tampil di Home Page.`, 'success');
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelectorAll('.btn-delete-partner').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextPartners = (ds.partners || []).filter((p) => p.id !== btn.dataset.id);
      try {
        await api.saveDormSettings({ partners: nextPartners });
        showToast('Mitra dihapus.', 'success');
        renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  container.querySelectorAll('[data-sim-room-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.selectedFloor = null;
      viewState.selectedRoomId = btn.dataset.simRoomId;
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    });
  });

  container.querySelectorAll('[data-sim-floor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState.selectedRoomId = null;
      viewState.selectedFloor = Number(btn.dataset.simFloor);
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    });
  });

  const closeFloorModal = () => {
    viewState.selectedFloor = null;
    renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
  };

  container.querySelector('#btn-close-floor-editor')?.addEventListener('click', closeFloorModal);
  container.querySelector('#btn-cancel-floor-editor')?.addEventListener('click', closeFloorModal);
  container.querySelector('#floor-editor-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'floor-editor-backdrop') closeFloorModal();
  });

  container.querySelector('#form-edit-sim-floor')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!viewState.selectedFloor) return;
    try {
      const res = await api.updateFloorRooms(viewState.selectedFloor, {
        type: container.querySelector('#ef-type').value,
        rentalMode: container.querySelector('#ef-rental-mode').value,
        gender: container.querySelector('#ef-gender').value,
        status: container.querySelector('#ef-status').value,
        customDailyPrice: container.querySelector('#ef-daily').value,
        customDailyNextPrice: container.querySelector('#ef-daily-next').value,
        customMonthlyPrice: container.querySelector('#ef-monthly').value,
        facilities: container.querySelector('#ef-facilities').value.trim(),
      });
      showToast(`Setting keseluruhan Lantai ${res.floor} (${res.updatedCount} kamar) berhasil disimpan ke database.`, 'success');
      viewState.selectedFloor = null;
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  const closeRoomModal = () => {
    viewState.selectedRoomId = null;
    renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
  };

  container.querySelector('#btn-close-room-editor')?.addEventListener('click', closeRoomModal);
  container.querySelector('#btn-cancel-room-editor')?.addEventListener('click', closeRoomModal);
  container.querySelector('#room-editor-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'room-editor-backdrop') closeRoomModal();
  });

  container.querySelector('#form-edit-sim-room')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedRoom) return;
    try {
      await api.updateRoom(selectedRoom.id, {
        type: container.querySelector('#er-type').value,
        rentalMode: container.querySelector('#er-rental-mode').value,
        gender: container.querySelector('#er-gender').value,
        ...(selectedRoom.status !== 'terisi' ? { status: container.querySelector('#er-status').value } : {}),
        customDailyPrice: container.querySelector('#er-daily').value || 0,
        customDailyNextPrice: container.querySelector('#er-daily-next').value || 0,
        customMonthlyPrice: container.querySelector('#er-monthly').value || 0,
        facilities: container.querySelector('#er-facilities').value.trim(),
      });
      showToast(`Pengaturan kamar ${selectedRoom.number} berhasil disimpan ke database.`, 'success');
      viewState.selectedRoomId = null;
      renderRoleSettingsView(container, { user, profile, onBack, onSelfRoleChanged });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
