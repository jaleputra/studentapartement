import { ROOM_TYPES } from './constants.js';

/**
 * Konfigurasi tarif sewa Student Apartment sesuai ketentuan resmi:
 *
 * Harian:
 * - Kipas: Hari Pertama Rp 75.000 | Hari ke-2 dst Rp 50.000/orang (Maks 2 Orang)
 * - AC:    Hari Pertama Rp 150.000 | Hari ke-2 dst Rp 100.000/orang (Maks 2 Orang)
 *
 * Bulanan:
 * - Kipas: Rp 400.000 / bulan (Maks 2 Orang)
 * - AC:    Rp 600.000 / bulan (Jika 1 Orang: Rp 1.000.000)
 */
export const PRICING_CONFIG = Object.freeze({
  harian: {
    [ROOM_TYPES.KIPAS]: {
      label: 'Kamar Kipas (Harian)',
      firstDayRate: 75_000,
      nextDayRatePerPerson: 50_000,
      maxOccupants: 2,
    },
    [ROOM_TYPES.AC]: {
      label: 'Kamar AC (Harian)',
      firstDayRate: 150_000,
      nextDayRatePerPerson: 100_000,
      maxOccupants: 2,
    },
  },
  bulanan: {
    [ROOM_TYPES.KIPAS]: {
      label: 'Kamar Kipas (Bulanan)',
      ratePerMonth: 400_000,
      singleOccupantRate: 400_000,
      maxOccupants: 2,
    },
    [ROOM_TYPES.AC]: {
      label: 'Kamar AC (Bulanan)',
      ratePerMonthPerPerson: 600_000,
      singleOccupantRate: 1_000_000,
      maxOccupants: 2,
    },
  },
});
