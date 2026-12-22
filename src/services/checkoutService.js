import {
  CHECKIN_RULES,
  OB_TASK_STATUS,
  OB_TASK_TYPES,
  RENTAL_TYPES,
  RESERVATION_STATUS,
  ROOM_STATUS,
} from '../config/constants.js';
import { diffDays } from '../utils/dateHelper.js';

/**
 * Langkah 1 Check-out Harian: Mengirim pengingat check-out (sebelum jam 12.00 WIB).
 */
export function sendCheckoutReminder(store, reservationId) {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }
  reservation.checkoutReminderSent = true;
  store.save();
  return reservation;
}

function applyPartialGuestCheckout(store, reservation, checkoutScope) {
  const checkedOut = Array.isArray(reservation.checkedOutGuests) ? [...reservation.checkedOutGuests] : [];
  const guest2 = Array.isArray(reservation.additionalOccupants) ? reservation.additionalOccupants[0] : null;
  let leavingName = reservation.residentName;

  if (checkoutScope === 'guest_2' && guest2) {
    leavingName = guest2.name || 'Penghuni 2';
    reservation.additionalOccupants = [];
  } else if (checkoutScope === 'guest_1' && guest2) {
    leavingName = reservation.residentName;
    reservation.residentName = guest2.name || reservation.residentName;
    reservation.additionalOccupants = [];
  }

  checkedOut.push({ name: leavingName, scope: checkoutScope, checkedOutAt: new Date().toISOString() });
  reservation.checkedOutGuests = checkedOut;
  reservation.occupants = 1;
  reservation.checkoutScope = checkoutScope;

  const obTask = {
    id: `OB-${Date.now().toString().slice(-5)}`,
    roomId: reservation.roomId,
    reservationId: reservation.id,
    rentalType: reservation.rentalType,
    type: OB_TASK_TYPES.PEMERIKSAAN_CHECKOUT,
    checkoutScope,
    title: `Pengembalian Kunci (${leavingName})`,
    description: `Check-out 1 tamu (${leavingName}). Ambil kunci & cek kamar; penghuni lain (${reservation.residentName}) masih menempati Kamar ${reservation.roomId}.`,
    status: OB_TASK_STATUS.BELUM_DIKERJAKAN,
    checklist: {
      inventaris: false,
      fasilitas: false,
      kebersihan: false,
    },
    damageFee: 0,
    notes: '',
    createdAt: new Date().toISOString(),
  };

  store.data.obTasks.unshift(obTask);
  store.logActivity(reservation.roomId, `Check-out 1 Tamu (${leavingName}) → OB Pengembalian Kunci`, 'checkout');
  return { reservation, obTask, partial: true };
}

/**
 * Langkah 2 Check-out Harian: Ajukan check-out melalui website.
 * Bisa memilih 1 tamu (jika berdua) atau seluruhnya.
 * Memicu tugas Pemeriksaan & Pengembalian Kunci oleh OB.
 */
export function requestDailyCheckout(store, reservationId, { checkoutScope = 'all' } = {}) {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }
  if (reservation.rentalType !== RENTAL_TYPES.HARIAN) {
    throw new Error('Reservasi ini bertipe bulanan. Gunakan alur pengajuan check-out bulanan.');
  }
  if (![RESERVATION_STATUS.CHECKED_IN, RESERVATION_STATUS.SIAP_CHECKIN].includes(reservation.status)) {
    throw new Error(`Tidak dapat mengajukan check-out pada status "${reservation.status}".`);
  }

  if (Number(reservation.occupants) === 2 && ['guest_1', 'guest_2'].includes(checkoutScope)) {
    return applyPartialGuestCheckout(store, reservation, checkoutScope);
  }

  reservation.checkoutScope = 'all';
  reservation.status = RESERVATION_STATUS.PEMERIKSAAN_OB;
  reservation.checkoutRequestedAt = new Date().toISOString();

  const room = store.data.rooms.find((r) => r.id === reservation.roomId);
  if (room) {
    room.status = ROOM_STATUS.MAINTENANCE;
  }

  const obTask = {
    id: `OB-${Date.now().toString().slice(-5)}`,
    roomId: reservation.roomId,
    reservationId: reservation.id,
    rentalType: RENTAL_TYPES.HARIAN,
    type: OB_TASK_TYPES.PEMERIKSAAN_CHECKOUT,
    checkoutScope: 'all',
    title: 'Pemeriksaan Check-out & Pengembalian Kunci',
    description: 'Periksa inventaris, fasilitas, kebersihan, dan pengembalian kunci kamar.',
    status: OB_TASK_STATUS.BELUM_DIKERJAKAN,
    checklist: {
      inventaris: false,
      fasilitas: false,
      kebersihan: false,
    },
    damageFee: 0,
    notes: '',
    createdAt: new Date().toISOString(),
  };

  store.data.obTasks.unshift(obTask);
  store.logActivity(reservation.roomId, 'Check-out Seluruh Tamu → OB Pengembalian Kunci', 'checkout');

  return { reservation, obTask };
}

/**
 * Langkah 1 Check-out Bulanan:
 * Ajukan pemberitahuan keluar minimal 14–30 hari sebelumnya.
 * Bisa memilih 1 tamu (jika berdua) atau seluruhnya.
 * Memicu tugas Pemeriksaan kamar & pengembalian kunci oleh OB (Langkah 2).
 */
export function requestMonthlyCheckout(store, reservationId, { noticeDate, plannedCheckoutDate, checkoutScope = 'all' }) {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }
  if (reservation.rentalType !== RENTAL_TYPES.BULANAN) {
    throw new Error('Reservasi ini bertipe harian. Gunakan alur check-out harian.');
  }
  if (reservation.status !== RESERVATION_STATUS.CHECKED_IN) {
    throw new Error(`Penghuni harus berstatus checked_in untuk mengajukan keluar (status saat ini: ${reservation.status}).`);
  }
  if (!noticeDate || !plannedCheckoutDate) {
    throw new Error('Tanggal pemberitahuan dan tanggal rencana keluar wajib diisi.');
  }

  const noticeDays = diffDays(noticeDate, plannedCheckoutDate);
  if (noticeDays < CHECKIN_RULES.MONTHLY_NOTICE_MIN_DAYS || noticeDays > CHECKIN_RULES.MONTHLY_NOTICE_MAX_DAYS) {
    throw new Error(
      `Pemberitahuan keluar bulanan harus diajukan ${CHECKIN_RULES.MONTHLY_NOTICE_MIN_DAYS}–${CHECKIN_RULES.MONTHLY_NOTICE_MAX_DAYS} hari sebelum tanggal keluar (terhitung ${noticeDays} hari).`
    );
  }

  if (Number(reservation.occupants) === 2 && ['guest_1', 'guest_2'].includes(checkoutScope)) {
    return applyPartialGuestCheckout(store, reservation, checkoutScope);
  }

  reservation.checkoutScope = 'all';
  reservation.noticeDaysBeforeCheckout = noticeDays;
  reservation.plannedCheckoutDate = plannedCheckoutDate;
  reservation.status = RESERVATION_STATUS.PEMERIKSAAN_OB;
  reservation.checkoutRequestedAt = new Date().toISOString();

  const room = store.data.rooms.find((r) => r.id === reservation.roomId);
  if (room) {
    room.status = ROOM_STATUS.MAINTENANCE;
  }

  const obTask = {
    id: `OB-${Date.now().toString().slice(-5)}`,
    roomId: reservation.roomId,
    reservationId: reservation.id,
    rentalType: RENTAL_TYPES.BULANAN,
    type: OB_TASK_TYPES.PEMERIKSAAN_CHECKOUT,
    checkoutScope: 'all',
    title: 'Pemeriksaan Check-out Bulanan & Pengembalian Kunci',
    description: 'Periksa inventaris, fasilitas, kebersihan, dan pengembalian kunci sebelum penyelesaian tagihan.',
    status: OB_TASK_STATUS.BELUM_DIKERJAKAN,
    checklist: {
      inventaris: false,
      fasilitas: false,
      kebersihan: false,
    },
    damageFee: 0,
    notes: '',
    createdAt: new Date().toISOString(),
  };

  store.data.obTasks.unshift(obTask);
  store.logActivity(reservation.roomId, 'Pemberitahuan Keluar Bulanan', 'checkout');

  return { reservation, obTask, noticeDays };
}

/**
 * Langkah 3 & 4 Check-out Bulanan:
 * Administrasi & penyelesaian tagihan -> Status penghuni menjadi tidak aktif.
 */
export function settleMonthlyBilling(store, reservationId, { extraChargesPaid = true } = {}) {
  const reservation = store.data.reservations.find((r) => r.id === reservationId);
  if (!reservation) {
    throw new Error('Reservasi tidak ditemukan.');
  }
  if (reservation.rentalType !== RENTAL_TYPES.BULANAN) {
    throw new Error('Penyelesaian tagihan akhir hanya berlaku untuk check-out bulanan.');
  }
  if (reservation.status !== RESERVATION_STATUS.PENYELESAIAN_TAGIHAN) {
    throw new Error('Kamar harus melewati pemeriksaan OB terlebih dahulu sebelum penyelesaian tagihan.');
  }
  if (!extraChargesPaid) {
    throw new Error('Tagihan administrasi belum diselesaikan.');
  }

  reservation.billingSettled = true;
  reservation.status = RESERVATION_STATUS.SELESAI;
  reservation.checkedOutAt = new Date().toISOString();

  const resident = store.data.residents.find((res) => res.id === reservation.residentId);
  if (resident) {
    resident.isActive = false;
  }

  const room = store.data.rooms.find((r) => r.id === reservation.roomId);
  if (room) {
    room.status = ROOM_STATUS.TERSEDIA;
    room.currentResidentId = null;
  }

  store.logActivity(reservation.roomId, 'Check-out Bulanan Selesai', 'checkout');
  return { reservation, resident, room };
}
