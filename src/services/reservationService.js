import {
  CHECKIN_RULES,
  PAYMENT_STATUS,
  RENTAL_TYPES,
  RESERVATION_STATUS,
  ROOM_STATUS,
} from '../config/constants.js';
import { addDays, addMonths, diffDays } from '../utils/dateHelper.js';
import { calculateRentalPrice } from './pricingService.js';

/**
 * Simulasi Scan QR Code di Resepsionis (Langkah 1 Check-in Harian & Bulanan).
 */
export function scanReceptionQr() {
  const token = `QR-RESEPSIONIS-SA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  return {
    qrToken: token,
    location: 'Resepsionis Utama Student Apartment',
    scannedAt: new Date().toISOString(),
    message: 'QR Code resepsionis berhasil dipindai. Silakan lanjutkan pengisian data.',
  };
}

/**
 * Membuat reservasi baru (Harian atau Bulanan).
 */
export function createReservation(store, payload) {
  const {
    qrToken,
    rentalType,
    roomId,
    residentName,
    phone,
    email,
    userId = null,
    userEmail = '',
    identityNumber,
    occupantCategory = 'Mahasiswa',
    gender = 'putra',
    additionalOccupants = [],
    occupants = 1,
    checkInDate,
    checkOutDate,
    durationMonths = 1,
  } = payload;

  if (!residentName || !phone || !identityNumber) {
    throw new Error('Data diri (nama, nomor HP, dan nomor identitas) wajib diisi.');
  }
  if (!checkInDate) {
    throw new Error('Tanggal check-in wajib diisi.');
  }

  const room = store.data.rooms.find((r) => r.id === roomId);
  if (!room) {
    throw new Error(`Kamar ${roomId} tidak ditemukan.`);
  }
  if (room.status !== ROOM_STATUS.TERSEDIA) {
    throw new Error(`Kamar ${roomId} sedang tidak tersedia (status: ${room.status}).`);
  }
  if (room.rentalMode && room.rentalMode !== 'campuran' && room.rentalMode !== rentalType) {
    throw new Error(`Kamar ${roomId} khusus untuk sewa ${room.rentalMode}.`);
  }
  const normalizedGender = ['putra', 'putri'].includes(gender) ? gender : 'putra';
  if (room.gender && room.gender !== 'campur' && room.gender !== normalizedGender) {
    throw new Error(`Kamar ${roomId} khusus untuk ${room.gender === 'putra' ? 'Putra (Laki-laki)' : 'Putri (Perempuan)'}.`);
  }

  let computedCheckOutDate;
  let duration;
  let months = 0;
  let days = 0;

  if (rentalType === RENTAL_TYPES.HARIAN) {
    computedCheckOutDate = checkOutDate || addDays(checkInDate, 1);
    days = diffDays(checkInDate, computedCheckOutDate);
    if (days < 1) {
      throw new Error('Tanggal check-out harian minimal 1 hari setelah tanggal check-in (14.00 – 12.00 besoknya).');
    }
    duration = days;
  } else if (rentalType === RENTAL_TYPES.BULANAN) {
    months = Number(durationMonths);
    if (!Number.isInteger(months) || months < 1) {
      throw new Error('Periode sewa bulanan minimal 1 bulan.');
    }
    computedCheckOutDate = addMonths(checkInDate, months);
    days = diffDays(checkInDate, computedCheckOutDate);
    duration = months;
  } else {
    throw new Error('Tipe sewa tidak valid. Pilih "harian" atau "bulanan".');
  }

  const ALLOWED_CATEGORIES = ['Mahasiswa', 'Pemagang', 'Karyawan', 'Dosen', 'Staff Minori Group'];
  const normalizedCategory = ALLOWED_CATEGORIES.includes(occupantCategory) ? occupantCategory : 'Mahasiswa';

  const normalizedAdditional = [];
  if (Number(occupants) === 2) {
    const second = Array.isArray(additionalOccupants) ? additionalOccupants[0] : null;
    if (!second?.name?.trim() || !second?.phone?.trim() || !second?.identityNumber?.trim()) {
      throw new Error('Data diri Penghuni 2 (Nama, No. HP, dan No KTM/NIP) wajib diisi karena memilih 2 orang.');
    }
    const secondCat = ALLOWED_CATEGORIES.includes(second.occupantCategory) ? second.occupantCategory : 'Mahasiswa';
    normalizedAdditional.push({
      name: second.name.trim(),
      phone: second.phone.trim(),
      identityNumber: second.identityNumber.trim(),
      email: (second.email || '').trim(),
      occupantCategory: secondCat,
    });
  }

  const priceResult = calculateRentalPrice({
    rentalType,
    roomType: room.type,
    duration,
    occupants,
    dormSettings: store.data.dormSettings || null,
    room,
  });

  const residentId = `RES-${Date.now().toString().slice(-5)}`;
  const resident = {
    id: residentId,
    userId: userId || null,
    name: residentName.trim(),
    phone: phone.trim(),
    email: (email || '').trim(),
    identityNumber: identityNumber.trim(),
    occupantCategory: normalizedCategory,
    gender: normalizedGender,
    rentalType,
    roomId: room.id,
    isActive: true,
  };
  store.data.residents.push(resident);

  const reservationId = `RSV-${Date.now().toString().slice(-6)}`;
  const reservation = {
    id: reservationId,
    qrToken,
    residentId,
    userId: userId || null,
    userEmail: String(userEmail || email || '').trim().toLowerCase(),
    residentName: resident.name,
    occupantCategory: normalizedCategory,
    gender: normalizedGender,
    roomId: room.id,
    roomType: room.type,
    rentalType,
    occupants: Number(occupants),
    additionalOccupants: normalizedAdditional,
    checkInDate,
    checkOutDate: computedCheckOutDate,
    checkInTime: `${CHECKIN_RULES.CHECKIN_HOUR} WIB`,
    checkOutTime: `${CHECKIN_RULES.CHECKOUT_HOUR} WIB`,
    durationDays: days,
    durationMonths: months,
    totalPrice: priceResult.totalPrice,
    priceBreakdown: priceResult.breakdown,
    paymentStatus: PAYMENT_STATUS.BELUM_BAYAR,
    status: RESERVATION_STATUS.MENUNGGU_PEMBAYARAN,
    smartDoorPin: null,
    checkoutReminderSent: false,
    noticeDaysBeforeCheckout: null,
    extraCharges: 0,
    billingSettled: false,
    createdAt: new Date().toISOString(),
  };

  store.data.reservations.unshift(reservation);
  // Tandai kamar terisi sementara menunggu pembayaran/check-in
  room.status = ROOM_STATUS.TERISI;
  room.currentResidentId = residentId;

  store.logActivity(room.id, `Reservasi (${rentalType})`, 'reservation');
  return reservation;
}

/**
 * Langkah akhir Check-in: Masuk kamar menggunakan PIN Smart Door.
 * PIN hanya aktif jika pembayaran sudah terverifikasi.
 */
export function checkInWithPin(store, reservationId, pinInput) {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }
  if (reservation.paymentStatus !== PAYMENT_STATUS.TERVERIFIKASI || !reservation.smartDoorPin) {
    throw new Error('PIN Smart Door belum tersedia. Pembayaran harus diverifikasi terlebih dahulu.');
  }
  if (String(pinInput).trim() !== String(reservation.smartDoorPin)) {
    throw new Error('PIN Smart Door tidak sesuai.');
  }
  if (reservation.status === RESERVATION_STATUS.CHECKED_IN) {
    return reservation;
  }
  if (reservation.status !== RESERVATION_STATUS.SIAP_CHECKIN) {
    throw new Error(`Status reservasi saat ini (${reservation.status}) tidak dapat melakukan check-in.`);
  }

  reservation.status = RESERVATION_STATUS.CHECKED_IN;
  reservation.checkedInAt = new Date().toISOString();

  const room = store.data.rooms.find((r) => r.id === reservation.roomId);
  if (room) {
    room.status = ROOM_STATUS.TERISI;
    room.currentResidentId = reservation.residentId;
  }

  store.logActivity(reservation.roomId, 'Check-in', 'checkin');
  return reservation;
}

/**
 * Pembatalan reservasi sesuai kebijakan pengelola (hanya sebelum check-in).
 */
export function cancelReservation(store, reservationId, reason = 'Dibatalkan oleh penghuni/pengelola') {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }
  if ([RESERVATION_STATUS.CHECKED_IN, RESERVATION_STATUS.SELESAI].includes(reservation.status)) {
    throw new Error('Reservasi yang sudah check-in atau selesai tidak dapat dibatalkan.');
  }

  reservation.status = RESERVATION_STATUS.DIBATALKAN;
  reservation.cancelReason = reason;

  const room = store.data.rooms.find((r) => r.id === reservation.roomId);
  if (room && room.currentResidentId === reservation.residentId) {
    room.status = ROOM_STATUS.TERSEDIA;
    room.currentResidentId = null;
  }

  const resident = store.data.residents.find((res) => res.id === reservation.residentId);
  if (resident) {
    resident.isActive = false;
  }

  store.logActivity(reservation.roomId, 'Pembatalan', 'cancel');
  return reservation;
}
