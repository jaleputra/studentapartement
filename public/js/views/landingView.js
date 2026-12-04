import { formatRupiah } from '../utils.js';

const COZY_ICONS = {
  home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`,
  calendar: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  bed: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"/><path d="M2 14h20"/><path d="M6 11V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4"/><path d="M4 18v2"/><path d="M20 18v2"/></svg>`,
  userCheck: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>`,
  qr: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v7h-6"/></svg>`,
  key: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>`,
  sparkles: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`,
  wind: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>`,
  snowflake: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/></svg>`,
  mapPin: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
};

const DEFAULT_TESTIMONIALS = [
  {
    name: 'Rizky Pratama',
    role: 'Mahasiswa',
    quote: 'Kamarnya super bersih dan tenang buat belajar. Proses bookingnya cepat banget, tinggal pilih kamar di denah terus bayar QRIS.',
  },
  {
    name: 'Ayu Lestari',
    role: 'Pemagang',
    quote: 'Suka banget sama suasana Japandi-nya yang cozy! Pintu pakai PIN Smart Door jadi terasa aman dan praktis tanpa bawa kunci fisik.',
  },
  {
    name: 'Dimas Wijaya',
    role: 'Staff Minori Group',
    quote: 'Lokasi strategis dan fasilitas lengkap. Ruang belajarnya nyaman untuk kerja remote atau diskusi sore.',
  },
];

export function renderLandingView(container, { pricing, dormSettings, rooms, onStartBooking, onGoAdminLogin }) {
  const dormName = dormSettings?.dormName || 'Student Apartment Takumi';
  const logoUrl = dormSettings?.logoUrl || '/images/logo-takumi.svg';
  const heroImg = dormSettings?.heroImageUrl || '/images/hero-apartment.jpg';
  const roomImg = dormSettings?.galleryRoomImageUrl || '/images/room-ac.jpg';
  const loungeImg = dormSettings?.galleryLoungeImageUrl || '/images/lounge-study.jpg';
  const address = dormSettings?.address || 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis';
  const partners = Array.isArray(dormSettings?.partners) ? dormSettings.partners : [];
  const hc = dormSettings?.homeContent || {};

  const testimonials =
    Array.isArray(hc.testimonials) && hc.testimonials.length > 0 ? hc.testimonials : DEFAULT_TESTIMONIALS;

  const availableCount = (rooms || []).filter((r) => r.status === 'tersedia').length;
  const totalRooms = (rooms || []).length;

  const dailyKipas = Number(dormSettings?.dailyKipasFirstDay ?? pricing?.harian?.kipas?.firstDayRate ?? 75000);
  const dailyAc = Number(dormSettings?.dailyAcFirstDay ?? pricing?.harian?.ac?.firstDayRate ?? 150000);
  const monthlyKipas = Number(dormSettings?.monthlyKipasRate ?? pricing?.bulanan?.kipas?.ratePerMonth ?? 400000);
  const monthlyAcSingle = Number(dormSettings?.monthlyAcSingleRate ?? pricing?.bulanan?.ac?.singleOccupantRate ?? 1000000);
  const startingDailyPrice = Math.min(dailyKipas, dailyAc);

  const facKipas = (dormSettings?.facilitiesKipas || 'Kipas Angin, Kasur Single, Lemari, Meja Belajar, Wi-Fi')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const facAc = (dormSettings?.facilitiesAc || 'AC, Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Dalam')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  container.innerHTML = `
    <div class="landing-page">
      <!-- Cozy Hero Section -->
      <section class="hero-section hero-cozy">
        <div class="hero-content">
          <div class="hero-pill cozy-pill">
            ${COZY_ICONS.home}
            <span>${hc.heroPill || 'Cozy Smart Living • Harian & Bulanan'}</span>
          </div>
          <h1 class="hero-title">
            ${hc.heroTitlePrefix || 'Istirahat Lebih Tenang & Hangat di'} <span>${dormName}</span>
          </h1>
          <p class="hero-desc">
            ${hc.heroDesc || 'Hunian bergaya Japandi yang bersih, tenang, dan nyaman untuk mahasiswa maupun profesional. Pilih kamar langsung dari denah lantai, bayar praktis via QRIS, dan masuk dengan PIN Smart Door.'}
          </p>
          <div class="hero-cta-row">
            <button type="button" id="btn-hero-booking" class="btn btn-cozy hero-btn-main">
              ${COZY_ICONS.bed}
              <span>${hc.heroPrimaryBtn || 'Booking Sekarang'}</span>
            </button>
            <button type="button" id="btn-hero-monthly" class="btn btn-outline hero-btn-sub">
              ${COZY_ICONS.calendar}
              <span>${hc.heroSecondaryBtn || 'Sewa Bulanan'}</span>
            </button>
          </div>
          <div class="hero-stats">
            <div class="hero-stat-item">
              <strong>${availableCount} / ${totalRooms || '—'}</strong>
              <span>Kamar Tersedia</span>
            </div>
            <div class="hero-stat-item">
              <strong>14.00 – 12.00</strong>
              <span>Check-in / Out WIB</span>
            </div>
            <div class="hero-stat-item">
              <strong>QRIS + Smart PIN</strong>
              <span>Instan &amp; Tanpa Ribet</span>
            </div>
          </div>
        </div>

        <div class="hero-visual">
          <div class="hero-flow-card">
            <div class="hero-flow-head">
              <span class="badge badge-blue">ALUR SINGKAT</span>
              <strong>5 Langkah Mudah Menginap</strong>
            </div>
            <div class="hero-flow-list">
              <div class="hero-flow-step">
                <div class="hero-flow-num">1</div>
                <div class="hero-flow-icon">${COZY_ICONS.bed}</div>
                <div class="hero-flow-text">
                  <strong>Klik ${hc.heroPrimaryBtn || 'Booking Sekarang'} / ${hc.heroSecondaryBtn || 'Sewa Bulanan'}</strong>
                  <span>Pilih kamar kosong &amp; tanggal pada denah lantai</span>
                </div>
              </div>
              <div class="hero-flow-arrow">↓</div>
              <div class="hero-flow-step">
                <div class="hero-flow-num">2</div>
                <div class="hero-flow-icon">${COZY_ICONS.userCheck}</div>
                <div class="hero-flow-text">
                  <strong>Isi Data Diri</strong>
                  <span>Data penghuni (1–2 orang) &amp; No KTM/NIP</span>
                </div>
              </div>
              <div class="hero-flow-arrow">↓</div>
              <div class="hero-flow-step">
                <div class="hero-flow-num">3</div>
                <div class="hero-flow-icon">${COZY_ICONS.qr}</div>
                <div class="hero-flow-text">
                  <strong>Bayar via QRIS</strong>
                  <span>Scan QRIS sesuai tagihan (batas booking &amp; check-in jam 12.00 WIB)</span>
                </div>
              </div>
              <div class="hero-flow-arrow">↓</div>
              <div class="hero-flow-step">
                <div class="hero-flow-num">4</div>
                <div class="hero-flow-icon">${COZY_ICONS.sparkles}</div>
                <div class="hero-flow-text">
                  <strong>Pembersihan Kamar oleh OB (12.00–14.00 WIB)</strong>
                  <span>Setelah pembayaran, kamar dibersihkan sebelum ditempati</span>
                </div>
              </div>
              <div class="hero-flow-arrow">↓</div>
              <div class="hero-flow-step">
                <div class="hero-flow-num">5</div>
                <div class="hero-flow-icon">${COZY_ICONS.key}</div>
                <div class="hero-flow-text">
                  <strong>Verifikasi, Terima PIN &amp; Masuk Kamar</strong>
                  <span>Admin terbitkan PIN Smart Door &amp; kamar siap dihuni pukul 14.00 WIB</span>
                </div>
              </div>
            </div>
            <div class="hero-flow-footer">
              <div>
                <span>Mulai dari</span>
                <strong>${formatRupiah(startingDailyPrice)} <small>/ hari</small></strong>
              </div>
              <span class="badge badge-green">Siap Huni</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Galeri Suasana Cozy -->
      <section class="landing-section">
        <div class="section-head">
          <span class="section-tag cozy-tag">${hc.galleryTag || 'SUASANA HUNIAN'}</span>
          <h2>${hc.galleryTitle || 'Hangat, Bersih & Nyaman Seperti di Rumah'}</h2>
          <p>${hc.galleryDesc || 'Dirancang khusus agar Anda bisa beristirahat dengan tenang sekaligus tetap produktif setiap hari.'}</p>
        </div>

        <div class="cozy-gallery">
          <article class="gallery-card">
            <div class="gallery-img-wrap">
              <img src="${heroImg}" alt="${hc.gallery1Title || 'Kamar Studio Minimalis'}" loading="lazy" />
            </div>
            <div class="gallery-caption">
              <h3>${hc.gallery1Title || 'Kamar Studio Minimalis'}</h3>
              <p>${hc.gallery1Desc || 'Pencahayaan hangat, meja belajar kayu, dan suasana tenang untuk fokus & istirahat.'}</p>
            </div>
          </article>
          <article class="gallery-card">
            <div class="gallery-img-wrap">
              <img src="${roomImg}" alt="${hc.gallery2Title || 'Kamar Executive'}" loading="lazy" />
            </div>
            <div class="gallery-caption">
              <h3>${hc.gallery2Title || 'Kamar Executive'}</h3>
              <p>${hc.gallery2Desc || 'Sejuk sepanjang hari dengan kasur nyaman, lemari luas, dan fasilitas kamar mandi dalam.'}</p>
            </div>
          </article>
          <article class="gallery-card">
            <div class="gallery-img-wrap">
              <img src="${loungeImg}" alt="${hc.gallery3Title || 'Ruang Belajar & Lounge'}" loading="lazy" />
            </div>
            <div class="gallery-caption">
              <h3>${hc.gallery3Title || 'Ruang Belajar & Lounge'}</h3>
              <p>${hc.gallery3Desc || 'Area komunal yang hangat dengan pencahayaan alami dan Wi-Fi cepat untuk belajar bersama.'}</p>
            </div>
          </article>
        </div>
      </section>

      <!-- Testimoni Penghuni -->
      <section class="landing-section">
        <div class="section-head">
          <span class="section-tag cozy-tag">${hc.testimonialTag || 'TESTIMONI PENGHUNI'}</span>
          <h2>${hc.testimonialTitle || `Cerita Nyaman Penghuni ${dormName}`}</h2>
          <p>${hc.testimonialDesc || 'Pengalaman langsung mahasiswa, pemagang, dan profesional yang tinggal bersama kami.'}</p>
        </div>

        <div class="testimonials-grid">
          ${testimonials.map((t) => {
            const initials = String(t.name || 'U')
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return `
              <article class="testimonial-card">
                <div class="testimonial-stars" aria-label="5 dari 5 bintang">★★★★★</div>
                <p class="testimonial-quote">“${t.quote}”</p>
                <div class="testimonial-author">
                  <div class="ig-ring">
                    <div class="testimonial-avatar">${initials}</div>
                  </div>
                  <div>
                    <strong>${t.name}</strong>
                    <span>${t.role}</span>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>

      <!-- Pilihan Tipe Kamar & Tarif -->
      <section class="landing-section">
        <div class="section-head">
          <span class="section-tag cozy-tag">${hc.roomTypesTag || 'TIPE KAMAR & TARIF'}</span>
          <h2>${hc.roomTypesTitle || 'Pilihan Kamar Nyaman Sesuai Kebutuhan'}</h2>
          <p>${hc.roomTypesDesc || 'Tarif resmi terhubung langsung dengan pengaturan pengelola untuk hunian harian maupun bulanan.'}</p>
        </div>

        <div class="grid-2">
          <div class="card promo-room-card">
            <div class="card-header">
              <div style="display:flex; align-items:center; gap:10px;">
                <span class="cozy-icon-badge cozy-icon-teal">${COZY_ICONS.wind}</span>
                <h3 class="card-title">${hc.kipasTitle || 'Kamar Kipas'}</h3>
              </div>
              <span class="badge badge-teal">${hc.kipasBadge || 'Ekonomis'}</span>
            </div>
            <div class="promo-prices">
              <div><span>Sewa Harian</span><strong>${formatRupiah(dailyKipas)} <small>/org hari 1</small></strong></div>
              <div><span>Sewa Bulanan</span><strong>${formatRupiah(monthlyKipas)} <small>/bulan</small></strong></div>
            </div>
            <div class="promo-fac-list">
              ${facKipas.map((f) => `<span class="fac-chip">✓ ${f}</span>`).join('')}
            </div>
            <button type="button" class="btn btn-teal btn-booking-shortcut" data-tab="checkin-harian" style="width:100%; margin-top:16px;">
              Pilih ${hc.kipasTitle || 'Kamar Kipas'} →
            </button>
          </div>

          <div class="card promo-room-card promo-room-featured">
            <div class="card-header">
              <div style="display:flex; align-items:center; gap:10px;">
                <span class="cozy-icon-badge">${COZY_ICONS.snowflake}</span>
                <h3 class="card-title">${hc.acTitle || 'Kamar AC'}</h3>
              </div>
              <span class="badge badge-blue">${hc.acBadge || 'Favorit'}</span>
            </div>
            <div class="promo-prices">
              <div><span>Sewa Harian</span><strong>${formatRupiah(dailyAc)} <small>/org hari 1</small></strong></div>
              <div><span>Sewa Bulanan</span><strong>${formatRupiah(monthlyAcSingle)} <small>/bulan (1 org)</small></strong></div>
            </div>
            <div class="promo-fac-list">
              ${facAc.map((f) => `<span class="fac-chip">✓ ${f}</span>`).join('')}
            </div>
            <button type="button" class="btn btn-cozy btn-booking-shortcut" data-tab="checkin-harian" style="width:100%; margin-top:16px;">
              Pilih ${hc.acTitle || 'Kamar AC'} →
            </button>
          </div>
        </div>
      </section>

      <!-- Section Kerjasama / Partner -->
      <section class="landing-section">
        <div class="section-head">
          <span class="section-tag cozy-tag">${hc.partnersTag || 'KERJASAMA & MITRA'}</span>
          <h2>${hc.partnersTitle || 'Didukung oleh Mitra Institusi & Perusahaan'}</h2>
        </div>

        ${
          partners.length
            ? `
              <div class="partners-showcase">
                ${partners.map((pt) => `
                  <div class="partner-logo-card" title="${pt.name}">
                    <img src="${pt.logoUrl}" alt="${pt.name}" />
                    <span>${pt.name}</span>
                  </div>
                `).join('')}
              </div>
            `
            : `
              <div class="card" style="text-align:center; color:var(--muted); font-size:13.5px;">
                Belum ada logo mitra ditambahkan. Admin dapat menambahkan logo perusahaan mitra di tab <strong>Setting Home Page</strong>.
              </div>
            `
        }
      </section>

      <!-- Footer: Alamat & Copyright -->
      <footer class="landing-footer landing-footer-full">
        <div class="footer-top-row">
          <div class="footer-brand-block">
            <div style="display:flex; align-items:center; gap:8px; color:var(--text);">
              <img src="${logoUrl}" alt="Logo ${dormName}" style="width:24px; height:24px; object-fit:contain; border-radius:6px;" />
              <strong>${dormName}</strong>
            </div>
            <div class="footer-address">
              ${COZY_ICONS.mapPin}
              <span>${address}</span>
            </div>
          </div>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <button type="button" id="btn-footer-booking" class="btn btn-cozy btn-sm">${hc.heroPrimaryBtn || 'Booking Sekarang'}</button>
            <button type="button" id="btn-footer-admin" class="btn btn-outline btn-sm">Login Admin</button>
          </div>
        </div>
        <div class="footer-copyright">
          &copy; ${new Date().getFullYear()} <strong>${hc.copyrightText || 'UBM & Bisnis Digital Takumi. All rights reserved.'}</strong>
        </div>
      </footer>
    </div>
  `;

  container.querySelector('#btn-hero-booking')?.addEventListener('click', () => onStartBooking('checkin-harian'));
  container.querySelector('#btn-hero-monthly')?.addEventListener('click', () => onStartBooking('checkin-bulanan'));
  container.querySelector('#btn-footer-booking')?.addEventListener('click', () => onStartBooking('checkin-harian'));
  container.querySelector('#btn-footer-admin')?.addEventListener('click', () => onGoAdminLogin());
  container.querySelectorAll('.btn-booking-shortcut').forEach((btn) => {
    btn.addEventListener('click', () => onStartBooking(btn.dataset.tab || 'checkin-harian'));
  });
}
