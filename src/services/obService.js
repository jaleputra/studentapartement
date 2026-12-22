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
    const fee = Math.max(0, Number(damageFee) || 0);
    task.damageFee = fee;

    if (fee > 0 && reservation) {
      // Berlaku Harian & Bulanan: jika ada biaya pergantian, tahan serah terima kunci sampai customer bayar & Finance validasi
      reservation.extraCharges = fee;
      reservation.billingSettled = false;
      reservation.status = RESERVATION_STATUS.PENYELESAIAN_TAGIHAN;
      if (room && (!task.checkoutScope || task.checkoutScope === 'all')) {
        room.status = ROOM_STATUS.MAINTENANCE;
      }
      store.logActivity(
        task.roomId,
        `Pemeriksaan Check-out OB: Biaya Pergantian Rp ${fee.toLocaleString('id-ID')} (Menunggu Bayar & Validasi Finance)`,
        'ob',
      );
    } else if (task.checkoutScope && task.checkoutScope !== 'all') {
      // Check-out parsial (1 tamu keluar, tidak ada biaya pergantian)
      if (reservation) {
        reservation.extraCharges = 0;
      }
      if (room) {
        room.status = ROOM_STATUS.TERISI;
      }
      store.logActivity(task.roomId, 'Pengecekan, Pembersihan & Pengembalian Kunci 1 Tamu Selesai', 'ob');
    } else {
      // Tidak ada biaya pergantian (Rp 0) — berlaku Harian & Bulanan: langsung selesai & serah terima kunci
      if (reservation) {
        reservation.extraCharges = 0;
        reservation.billingSettled = true;
        reservation.status = RESERVATION_STATUS.SELESAI;
        reservation.checkedOutAt = new Date().toISOString();
        const resident = store.data.residents.find((res) => res.id === reservation.residentId);
        if (resident) resident.isActive = false;
      }

      if (room) {
        room.status = ROOM_STATUS.TERSEDIA;
        room.currentResidentId = null;
      }

      store.logActivity(task.roomId, 'Check-out OB Selesai — Kunci Diserahterimakan & Kamar Tersedia', 'ob');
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
      if (reservation.status === RESERVATION_STATUS.PERSIAPAN_OB || reservation.status === RESERVATION_STATUS.MENUNGGU_VERIFIKASI) {
        reservation.status = RESERVATION_STATUS.SIAP_CHECKIN;
      }
    }
    store.logActivity(task.roomId, 'Pembersihan OB Selesai — Kamar Ready & PIN Aktif', 'ob');
  }

  store.save();
  return { task, reservation, room, nextTask };
}
