import { OB_TASK_STATUS, OB_TASK_TYPES, PAYMENT_STATUS, RESERVATION_STATUS, ROOM_STATUS } from '../config/constants.js';
import { generateSmartDoorPin } from '../utils/pinGenerator.js';

export function isReplacementPaymentMethod(method = '') {
  return String(method || '').toLowerCase().includes('pergantian');
}

function ensurePrepObTask(store, reservation) {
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
    title: 'Persiapan & Pembersihan Kamar',
    description: `Pembayaran tervalidasi Finance: ${reservation.residentName} akan masuk Kamar ${reservation.roomId} (${reservation.checkInDate}). Bersihkan kamar & siapkan akses sebelum tamu masuk.`,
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
 * Langkah 4 (Harian) / Langkah 3 (Bulanan): Penghuni scan QR & upload bukti bayar.
 * Terkirim ke Finance untuk pengecekan dan validasi (belum masuk ke OB).
 */
export function submitPayment(store, { reservationId, method = 'QRIS / Transfer Bank', proofUrl = '', proofName = '', paymentPurpose = 'sewa' }) {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }

  const isReplacement =
    paymentPurpose === 'biaya_pergantian' ||
    isReplacementPaymentMethod(method) ||
    (reservation.status === RESERVATION_STATUS.PENYELESAIAN_TAGIHAN && Number(reservation.extraCharges) > 0);

  if (isReplacement) {
    const amount = Number(reservation.extraCharges) || 0;
    if (amount <= 0) {
      throw new Error('Tidak ada tagihan biaya pergantian untuk reservasi ini.');
    }
    const payment = {
      id: `PAY-${Date.now().toString().slice(-6)}`,
      reservationId: reservation.id,
      residentName: reservation.residentName,
      roomId: reservation.roomId,
      amount,
      method: method && isReplacementPaymentMethod(method) ? method : 'Biaya Pergantian / Kerusakan (QRIS)',
      status: PAYMENT_STATUS.MENUNGGU_VERIFIKASI,
      proofUrl: String(proofUrl || ''),
      proofName: String(proofName || ''),
      verifiedBy: '',
      paidAt: new Date().toISOString(),
      verifiedAt: null,
    };

    store.data.payments.unshift(payment);
    reservation.status = RESERVATION_STATUS.PENYELESAIAN_TAGIHAN;
    store.logActivity(reservation.roomId, 'Upload Bukti Bayar Pergantian (Menunggu Finance)', 'payment');
    return { payment, reservation, isReplacement: true };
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
    proofUrl: String(proofUrl || ''),
    proofName: String(proofName || ''),
    verifiedBy: '',
    paidAt: new Date().toISOString(),
    verifiedAt: null,
  };

  store.data.payments.unshift(payment);
  reservation.paymentStatus = PAYMENT_STATUS.MENUNGGU_VERIFIKASI;
  reservation.status = RESERVATION_STATUS.MENUNGGU_VERIFIKASI;

  store.logActivity(reservation.roomId, 'Upload Bukti Pembayaran (Menunggu Finance)', 'payment');
  return { payment, reservation };
}

/**
 * Langkah 5 (Harian) / Langkah 4 (Bulanan): Finance / Super Admin memvalidasi pembayaran.
 * - Pembayaran sewa: menerbitkan PIN (ditahan sampai OB selesai) dan mengirim tugas persiapan ke OB.
 * - Pembayaran biaya pergantian: menyelesaikan check-out & serah terima kunci.
 */
export function verifyPayment(store, paymentId, { approved = true, actorRole = null, verifierEmail = '' } = {}) {
  if (actorRole && !['finance', 'super_admin'].includes(actorRole)) {
    throw new Error('Hanya role Finance atau Super Admin yang dapat memvalidasi pembayaran.');
  }
  const payment = store.data.payments.find((p) => p.id === paymentId);
  if (!payment) {
    throw new Error('Data pembayaran tidak ditemukan.');
  }
  const reservation = store.data.reservations.find((r) => r.id === payment.reservationId);
  if (!reservation) {
    throw new Error('Reservasi terkait tidak ditemukan.');
  }

  const isReplacement =
    isReplacementPaymentMethod(payment.method) ||
    reservation.status === RESERVATION_STATUS.PENYELESAIAN_TAGIHAN;

  if (isReplacement) {
    if (approved) {
      payment.status = PAYMENT_STATUS.TERVERIFIKASI;
      payment.verifiedAt = new Date().toISOString();
      payment.verifiedBy = verifierEmail || actorRole || 'finance';

      reservation.billingSettled = true;
      const room = store.data.rooms.find((r) => r.id === reservation.roomId);

      if (reservation.checkoutScope && reservation.checkoutScope !== 'all') {
        reservation.extraCharges = 0;
        reservation.status = RESERVATION_STATUS.CHECKED_IN;
        if (room) room.status = ROOM_STATUS.TERISI;
        store.logActivity(reservation.roomId, 'Biaya Pergantian Tervalidasi Finance — Kunci 1 Tamu Diserahterimakan', 'checkout');
      } else {
        reservation.status = RESERVATION_STATUS.SELESAI;
        reservation.checkedOutAt = new Date().toISOString();
        const resident = store.data.residents.find((res) => res.id === reservation.residentId);
        if (resident) resident.isActive = false;
        if (room) {
          room.status = ROOM_STATUS.TERSEDIA;
          room.currentResidentId = null;
        }
        store.logActivity(reservation.roomId, 'Biaya Pergantian Tervalidasi Finance — Kunci Diserahterimakan & Kamar Tersedia', 'checkout');
      }
      return { payment, reservation, isReplacement: true };
    } else {
      payment.status = PAYMENT_STATUS.DITOLAK;
      payment.verifiedBy = verifierEmail || actorRole || 'finance';
      reservation.status = RESERVATION_STATUS.PENYELESAIAN_TAGIHAN;
      store.logActivity(reservation.roomId, 'Bukti Bayar Pergantian Ditolak Finance', 'payment');
      return { payment, reservation, isReplacement: true };
    }
  }

  if (approved) {
    payment.status = PAYMENT_STATUS.TERVERIFIKASI;
    payment.verifiedAt = new Date().toISOString();
    payment.verifiedBy = verifierEmail || actorRole || 'finance';

    reservation.paymentStatus = PAYMENT_STATUS.TERVERIFIKASI;
    reservation.status = RESERVATION_STATUS.PERSIAPAN_OB;
    reservation.roomCleaned = false;
    reservation.smartDoorPin = reservation.smartDoorPin || generateSmartDoorPin();
    reservation.billingSettled = true;

    const obPrepTask = ensurePrepObTask(store, reservation);

    store.logActivity(reservation.roomId, 'Pembayaran Divalidasi Finance → Antrean OB', 'payment');
    return { payment, reservation, obPrepTask };
  } else {
    payment.status = PAYMENT_STATUS.DITOLAK;
    payment.verifiedBy = verifierEmail || actorRole || 'finance';
    reservation.paymentStatus = PAYMENT_STATUS.DITOLAK;
    reservation.status = RESERVATION_STATUS.MENUNGGU_PEMBAYARAN;
    reservation.smartDoorPin = null;

    store.logActivity(reservation.roomId, 'Pembayaran Ditolak Finance', 'payment');
    return { payment, reservation };
  }
}
