import { OB_TASK_STATUS, OB_TASK_TYPES, PAYMENT_STATUS, RENTAL_TYPES, RESERVATION_STATUS } from '../config/constants.js';
import { generateSmartDoorPin } from '../utils/pinGenerator.js';

function ensureDailyPrepObTask(store, reservation) {
  if (reservation.rentalType !== RENTAL_TYPES.HARIAN) return null;
  const alreadyExists = store.data.obTasks.some(
    (t) => t.reservationId === reservation.id && t.type === OB_TASK_TYPES.CLEANING_PERSIAPAN,
  );
  if (alreadyExists) return null;

  const task = {
    id: `OB-${Date.now().toString().slice(-6)}`,
    roomId: reservation.roomId,
    reservationId: reservation.id,
    rentalType: reservation.rentalType,
    type: OB_TASK_TYPES.CLEANING_PERSIAPAN,
    title: 'Persiapan & Pembersihan Kamar (12.00–14.00 WIB)',
    description: `Notifikasi Pembayaran Harian: ${reservation.residentName} akan menginap di Kamar ${reservation.roomId} (${reservation.checkInDate}). Bersihkan kamar antara pukul 12.00 – 14.00 WIB sebelum tamu masuk.`,
    status: OB_TASK_STATUS.BELUM_DIKERJAKAN,
    checklist: {
      inventaris: false,
      fasilitas: false,
      kebersihan: false,
    },
    damageFee: 0,
    notes: 'Pembersihan sebelum customer masuk (12.00 – 14.00 WIB).',
    createdAt: new Date().toISOString(),
  };

  store.data.obTasks.unshift(task);
  return task;
}

/**
 * Langkah 4 (Harian) / Langkah 3 (Bulanan): Penghuni melakukan pembayaran.
 */
export function submitPayment(store, { reservationId, method = 'QRIS / Transfer Bank' }) {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }
  if (reservation.paymentStatus === PAYMENT_STATUS.TERVERIFIKASI) {
    throw new Error('Pembayaran untuk reservasi ini sudah terverifikasi.');
  }

  const payment = {
    id: `PAY-${Date.now().toString().slice(-6)}`,
    reservationId: reservation.id,
    residentName: reservation.residentName,
    roomId: reservation.roomId,
    amount: reservation.totalPrice,
    method,
    status: PAYMENT_STATUS.MENUNGGU_VERIFIKASI,
    paidAt: new Date().toISOString(),
    verifiedAt: null,
  };

  store.data.payments.unshift(payment);
  reservation.paymentStatus = PAYMENT_STATUS.MENUNGGU_VERIFIKASI;
  reservation.status = RESERVATION_STATUS.MENUNGGU_VERIFIKASI;

  // Notifikasi otomatis ke OB untuk membersihkan kamar harian sebelum customer masuk (12.00–14.00 WIB)
  const obPrepTask = ensureDailyPrepObTask(store, reservation);

  store.logActivity(reservation.roomId, 'Pembayaran', 'payment');
  return { payment, reservation, obPrepTask };
}

/**
 * Langkah 5 (Harian) / Langkah 4 (Bulanan): Admin memverifikasi pembayaran.
 * Jika disetujui, sistem otomatis menerbitkan PIN Smart Door.
 */
export function verifyPayment(store, paymentId, { approved = true } = {}) {
  const payment = store.data.payments.find((p) => p.id === paymentId);
  if (!payment) {
    throw new Error('Data pembayaran tidak ditemukan.');
  }
  const reservation = store.data.reservations.find((r) => r.id === payment.reservationId);
  if (!reservation) {
    throw new Error('Reservasi terkait tidak ditemukan.');
  }

  if (approved) {
    payment.status = PAYMENT_STATUS.TERVERIFIKASI;
    payment.verifiedAt = new Date().toISOString();

    reservation.paymentStatus = PAYMENT_STATUS.TERVERIFIKASI;
    reservation.status = RESERVATION_STATUS.SIAP_CHECKIN;
    reservation.smartDoorPin = reservation.smartDoorPin || generateSmartDoorPin();
    reservation.billingSettled = true;

    ensureDailyPrepObTask(store, reservation);

    store.logActivity(reservation.roomId, 'Verifikasi Pembayaran & PIN Terbit', 'payment');
  } else {
    payment.status = PAYMENT_STATUS.DITOLAK;
    reservation.paymentStatus = PAYMENT_STATUS.DITOLAK;
    reservation.status = RESERVATION_STATUS.MENUNGGU_PEMBAYARAN;
    reservation.smartDoorPin = null;

    store.logActivity(reservation.roomId, 'Pembayaran Ditolak', 'payment');
  }

  return { payment, reservation };
}
