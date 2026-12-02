import {
  OB_TASK_STATUS,
  OB_TASK_TYPES,
  RENTAL_TYPES,
  RESERVATION_STATUS,
  ROOM_STATUS,
} from '../config/constants.js';

/**
 * Mulai mengerjakan tugas OB (Belum Dikerjakan -> Dalam Proses).
 */
export function startObTask(store, taskId) {
  const task = store.data.obTasks.find((t) => t.id === taskId);
  if (!task) {
    throw new Error('Tugas OB tidak ditemukan.');
  }
  if (task.status === OB_TASK_STATUS.SELESAI) {
    throw new Error('Tugas OB ini sudah selesai.');
  }
  task.status = OB_TASK_STATUS.DALAM_PROSES;
  task.startedAt = new Date().toISOString();
  store.logActivity(task.roomId, `OB Mulai: ${task.title}`, 'ob');
  return task;
}

/**
 * Selesaikan tugas OB:
 * - Pemeriksaan Check-out Harian -> membuat tugas Cleaning atau menandai kamar siap untuk tamu berikutnya.
 * - Pemeriksaan Check-out Bulanan -> meneruskan reservasi ke tahap Administrasi & Penyelesaian Tagihan.
 * - Cleaning Kamar -> Kamar kembali berstatus Tersedia (siap untuk tamu berikutnya).
 */
export function completeObTask(store, taskId, { checklist = {}, damageFee = 0, notes = '' } = {}) {
  const task = store.data.obTasks.find((t) => t.id === taskId);
  if (!task) {
    throw new Error('Tugas OB tidak ditemukan.');
  }
  if (task.status === OB_TASK_STATUS.SELESAI) {
    throw new Error('Tugas OB ini sudah diselesaikan.');
  }

  task.checklist = {
    inventaris: checklist.inventaris ?? true,
    fasilitas: checklist.fasilitas ?? true,
    kebersihan: checklist.kebersihan ?? true,
  };
  task.damageFee = Number(damageFee) || 0;
  task.notes = notes;
  task.status = OB_TASK_STATUS.SELESAI;
  task.completedAt = new Date().toISOString();

  const room = store.data.rooms.find((r) => r.id === task.roomId);
  const reservation = task.reservationId
    ? store.data.reservations.find((r) => r.id === task.reservationId)
    : null;

  let nextTask = null;

  if (task.type === OB_TASK_TYPES.PEMERIKSAAN_CHECKOUT) {
    if (reservation && reservation.rentalType === RENTAL_TYPES.BULANAN) {
      reservation.extraCharges = task.damageFee;
      reservation.status = RESERVATION_STATUS.PENYELESAIAN_TAGIHAN;
      store.logActivity(task.roomId, 'Pemeriksaan OB Selesai (Menunggu Tagihan)', 'ob');
    } else {
      // Check-out Harian: siapkan cleaning kamar atau langsung siap untuk tamu berikutnya
      if (reservation) {
        reservation.status = RESERVATION_STATUS.SELESAI;
        reservation.checkedOutAt = new Date().toISOString();
        const resident = store.data.residents.find((res) => res.id === reservation.residentId);
        if (resident) resident.isActive = false;
      }

      if (room) {
        room.status = ROOM_STATUS.TERSEDIA;
        room.currentResidentId = null;
      }

      nextTask = {
        id: `OB-${Date.now().toString().slice(-5)}`,
        roomId: task.roomId,
        reservationId: null,
        rentalType: task.rentalType,
        type: OB_TASK_TYPES.CLEANING_KAMAR,
        title: 'Cleaning Kamar',
        description: 'Persiapan kamar untuk penghuni berikutnya.',
        status: OB_TASK_STATUS.SELESAI,
        checklist: { inventaris: true, fasilitas: true, kebersihan: true },
        damageFee: 0,
        notes: 'Kamar siap untuk tamu berikutnya.',
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      };
      store.logActivity(task.roomId, 'Kamar Siap untuk Tamu Berikutnya', 'ob');
    }
  } else if (task.type === OB_TASK_TYPES.CLEANING_KAMAR) {
    if (room) {
      room.status = ROOM_STATUS.TERSEDIA;
      room.currentResidentId = null;
    }
    store.logActivity(task.roomId, 'Cleaning Selesai — Kamar Tersedia', 'ob');
  } else if (task.type === OB_TASK_TYPES.CLEANING_PERSIAPAN) {
    if (reservation) {
      reservation.roomCleaned = true;
    }
    store.logActivity(task.roomId, 'Pembersihan Pra-Check-in Selesai — Kamar Siap Dihuni', 'ob');
  }

  store.save();
  return { task, reservation, room, nextTask };
}
