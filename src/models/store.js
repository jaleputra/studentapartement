import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = process.env.VERCEL
  ? '/tmp/student-apartement-db.json'
  : join(__dirname, '../../data/db.json');

export function createDefaultHomeContent() {
  return {
    heroPill: 'Cozy Smart Living • Harian & Bulanan',
    heroTitlePrefix: 'Istirahat Lebih Tenang & Hangat di',
    heroDesc:
      'Hunian bergaya Japandi yang bersih, tenang, dan nyaman untuk mahasiswa maupun profesional. Pilih kamar langsung dari denah lantai, bayar praktis via QRIS, dan masuk dengan PIN Smart Door.',
    heroPrimaryBtn: 'Booking Sekarang',
    heroSecondaryBtn: 'Sewa Bulanan',
    galleryTag: 'SUASANA HUNIAN',
    galleryTitle: 'Hangat, Bersih & Nyaman Seperti di Rumah',
    galleryDesc: 'Dirancang khusus agar Anda bisa beristirahat dengan tenang sekaligus tetap produktif setiap hari.',
    gallery1Title: 'Kamar Studio Minimalis',
    gallery1Desc: 'Pencahayaan hangat, meja belajar kayu, dan suasana tenang untuk fokus & istirahat.',
    gallery2Title: 'Kamar Executive',
    gallery2Desc: 'Sejuk sepanjang hari dengan kasur nyaman, lemari luas, dan fasilitas kamar mandi dalam.',
    gallery3Title: 'Ruang Belajar & Lounge',
    gallery3Desc: 'Area komunal yang hangat dengan pencahayaan alami dan Wi-Fi cepat untuk belajar bersama.',
    testimonialTag: 'TESTIMONI PENGHUNI',
    testimonialTitle: 'Cerita Nyaman Penghuni',
    testimonialDesc: 'Pengalaman langsung mahasiswa, pemagang, dan profesional yang tinggal bersama kami.',
    testimonials: [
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
    ],
    roomTypesTag: 'TIPE KAMAR & TARIF',
    roomTypesTitle: 'Pilihan Kamar Nyaman Sesuai Kebutuhan',
    roomTypesDesc: 'Tarif resmi terhubung langsung dengan pengaturan pengelola untuk hunian harian maupun bulanan.',
    kipasTitle: 'Kamar Kipas',
    kipasBadge: 'Ekonomis',
    acTitle: 'Kamar AC',
    acBadge: 'Favorit',
    partnersTag: 'KERJASAMA & MITRA',
    partnersTitle: 'Didukung oleh Mitra Institusi & Perusahaan',
    copyrightText: 'UBM & Bisnis Digital Takumi. All rights reserved.',
  };
}

export function createDefaultDormSettings() {
  return {
    id: 'default',
    dormName: 'Student Apartment',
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
    qrisImageUrl: '',
    logoUrl: '/images/logo-takumi.svg',
    heroImageUrl: '/images/hero-apartment.jpg',
    galleryRoomImageUrl: '/images/room-ac.jpg',
    galleryLoungeImageUrl: '/images/lounge-study.jpg',
    address: 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis',
    partners: [],
    homeContent: createDefaultHomeContent(),
  };
}

/**
 * Struktur data awal kosong (tanpa data dummy) agar aplikasi siap dicoba dengan data real.
 */
export function createSeedData() {
  return {
    dormSettings: createDefaultDormSettings(),
    rooms: [],
    residents: [],
    reservations: [],
    payments: [],
    obTasks: [],
    activities: [],
    expenses: [],
  };
}

/**
 * Store berbasis JSON file (atau in-memory untuk testing).
 */
export class JsonStore {
  constructor(dbPath = DEFAULT_DB_PATH, { persist = true } = {}) {
    this.dbPath = dbPath;
    this.persist = persist;
    this.data = this.load();
  }

  load() {
    if (this.persist && existsSync(this.dbPath)) {
      const raw = readFileSync(this.dbPath, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        ...createSeedData(),
        ...parsed,
        dormSettings: {
          ...createDefaultDormSettings(),
          ...(parsed.dormSettings || {}),
        },
      };
    }
    const seed = createSeedData();
    if (this.persist) {
      this.save(seed);
    }
    return seed;
  }

  save(nextData = this.data) {
    this.data = nextData;
    if (!this.persist) return;
    try {
      mkdirSync(dirname(this.dbPath), { recursive: true });
      writeFileSync(this.dbPath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      // Abaikan error write pada filesystem read-only (mis. serverless environment)
      console.warn('[Store] Gagal menulis file lokal:', err.message);
    }
  }

  reset() {
    const seed = createSeedData();
    this.save(seed);
    return this.data;
  }

  logActivity(roomId, action, category = 'info') {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.data.activities.unshift({
      id: `ACT-${Date.now()}`,
      roomId,
      action,
      time: `${hh}:${mm}`,
      category,
    });
    if (this.data.activities.length > 25) {
      this.data.activities = this.data.activities.slice(0, 25);
    }
    this.save();
  }
}

export const defaultStore = new JsonStore();
