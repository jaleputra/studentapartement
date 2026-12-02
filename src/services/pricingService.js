import { CHECKIN_RULES, RENTAL_TYPES, ROOM_TYPES } from '../config/constants.js';
import { PRICING_CONFIG } from '../config/pricing.js';

/**
 * Menghitung biaya sewa Harian & Bulanan sesuai ketentuan Student Apartment.
 *
 * Harian:
 * - Kipas: Hari Pertama Rp 75.000, Hari ke-2 dst Rp 50.000/orang (Maks 2 Orang)
 * - AC:    Hari Pertama Rp 150.000, Hari ke-2 dst Rp 100.000/orang (Maks 2 Orang)
 *
 * Bulanan:
 * - Kipas: Rp 400.000 / bulan (Maks 2 Orang)
 * - AC:    Rp 600.000 / bulan per orang (Jika 1 Orang: Rp 1.000.000 / bulan)
 */
export function buildPricingConfigFromSettings(dormSettings) {
  if (!dormSettings) return PRICING_CONFIG;
  return {
    harian: {
      [ROOM_TYPES.KIPAS]: {
        label: 'Kamar Kipas (Harian)',
        firstDayRate: Number(dormSettings.dailyKipasFirstDay) || PRICING_CONFIG.harian[ROOM_TYPES.KIPAS].firstDayRate,
        nextDayRatePerPerson: Number(dormSettings.dailyKipasNextDay) || PRICING_CONFIG.harian[ROOM_TYPES.KIPAS].nextDayRatePerPerson,
        maxOccupants: 2,
      },
      [ROOM_TYPES.AC]: {
        label: 'Kamar AC (Harian)',
        firstDayRate: Number(dormSettings.dailyAcFirstDay) || PRICING_CONFIG.harian[ROOM_TYPES.AC].firstDayRate,
        nextDayRatePerPerson: Number(dormSettings.dailyAcNextDay) || PRICING_CONFIG.harian[ROOM_TYPES.AC].nextDayRatePerPerson,
        maxOccupants: 2,
      },
    },
    bulanan: {
      [ROOM_TYPES.KIPAS]: {
        label: 'Kamar Kipas (Bulanan)',
        ratePerMonth: Number(dormSettings.monthlyKipasRate) || PRICING_CONFIG.bulanan[ROOM_TYPES.KIPAS].ratePerMonth,
        singleOccupantRate: Number(dormSettings.monthlyKipasRate) || PRICING_CONFIG.bulanan[ROOM_TYPES.KIPAS].singleOccupantRate,
        maxOccupants: 2,
      },
      [ROOM_TYPES.AC]: {
        label: 'Kamar AC (Bulanan)',
        ratePerMonthPerPerson: Number(dormSettings.monthlyAcPerPersonRate) || PRICING_CONFIG.bulanan[ROOM_TYPES.AC].ratePerMonthPerPerson,
        singleOccupantRate: Number(dormSettings.monthlyAcSingleRate) || PRICING_CONFIG.bulanan[ROOM_TYPES.AC].singleOccupantRate,
        maxOccupants: 2,
      },
    },
  };
}

export function calculateRentalPrice({ rentalType, roomType, duration = 1, occupants = 1, dormSettings = null, room = null }) {
  const activePricing = buildPricingConfigFromSettings(dormSettings);
  if (![RENTAL_TYPES.HARIAN, RENTAL_TYPES.BULANAN].includes(rentalType)) {
    throw new Error('Tipe sewa harus "harian" atau "bulanan".');
  }
  if (![ROOM_TYPES.KIPAS, ROOM_TYPES.AC].includes(roomType)) {
    throw new Error('Tipe kamar harus "kipas" atau "ac".');
  }

  const parsedOccupants = Number(occupants);
  if (!Number.isInteger(parsedOccupants) || parsedOccupants < 1 || parsedOccupants > CHECKIN_RULES.MAX_OCCUPANTS_PER_ROOM) {
    throw new Error(`Jumlah penghuni harus 1 sampai ${CHECKIN_RULES.MAX_OCCUPANTS_PER_ROOM} orang per kamar.`);
  }

  const parsedDuration = Number(duration);
  if (!Number.isInteger(parsedDuration) || parsedDuration < 1) {
    throw new Error('Durasi sewa minimal 1 hari/bulan.');
  }

  if (rentalType === RENTAL_TYPES.HARIAN) {
    const rule = activePricing.harian[roomType];
    const firstDayRate = room?.customDailyPrice > 0 ? Number(room.customDailyPrice) : rule.firstDayRate;
    const firstDayCost = firstDayRate * parsedOccupants;
    const nextDayRate = room?.customDailyNextPrice > 0 ? Number(room.customDailyNextPrice) : rule.nextDayRatePerPerson;
    const extraDays = Math.max(0, parsedDuration - 1);
    const extraDaysCost = extraDays * nextDayRate * parsedOccupants;
    const totalPrice = firstDayCost + extraDaysCost;

    return {
      rentalType,
      roomType,
      duration: parsedDuration,
      unit: 'hari',
      occupants: parsedOccupants,
      breakdown: {
        firstDayCost,
        extraDays,
        nextDayRatePerPerson: nextDayRate,
        extraDaysCost,
      },
      totalPrice,
    };
  }

  // Bulanan
  const rule = activePricing.bulanan[roomType];
  let monthlyRate;
  if (room?.customMonthlyPrice > 0) {
    monthlyRate = Number(room.customMonthlyPrice);
  } else if (roomType === ROOM_TYPES.KIPAS) {
    monthlyRate = rule.ratePerMonth;
  } else {
    monthlyRate = parsedOccupants === 1
      ? rule.singleOccupantRate
      : rule.ratePerMonthPerPerson * parsedOccupants;
  }

  const totalPrice = monthlyRate * parsedDuration;
  return {
    rentalType,
    roomType,
    duration: parsedDuration,
    unit: 'bulan',
    occupants: parsedOccupants,
    breakdown: {
      monthlyRate,
      months: parsedDuration,
    },
    totalPrice,
  };
}
