import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PAYMENT_STATUS, RENTAL_TYPES, RESERVATION_STATUS, ROOM_STATUS, ROOM_TYPES } from '../src/config/constants.js';
import { JsonStore } from '../src/models/store.js';
import { requestDailyCheckout, requestMonthlyCheckout, settleMonthlyBilling } from '../src/services/checkoutService.js';
import { completeObTask, startObTask } from '../src/services/obService.js';
import { submitPayment, verifyPayment } from '../src/services/paymentService.js';
import { calculateRentalPrice } from '../src/services/pricingService.js';
import { checkInWithPin, createReservation, scanReceptionQr } from '../src/services/reservationService.js';

function createMemoryStore() {
  const store = new JsonStore(null, { persist: false });
  store.data.rooms.push(
    { id: 'A-105', number: 'A-105', floor: 1, type: ROOM_TYPES.KIPAS, status: ROOM_STATUS.TERSEDIA, currentResidentId: null },
    { id: 'A-106', number: 'A-106', floor: 1, type: ROOM_TYPES.AC, status: ROOM_STATUS.TERSEDIA, currentResidentId: null },
  );
  return store;
}

describe('Perhitungan Harga Sewa Harian & Bulanan', () => {
  it('menghitung tarif harian Kipas & AC dengan benar', () => {
    const kipas1 = calculateRentalPrice({ rentalType: RENTAL_TYPES.HARIAN, roomType: ROOM_TYPES.KIPAS, duration: 1, occupants: 2 });
    assert.equal(kipas1.totalPrice, 150000); // (75.000 * 2)

    const kipas2 = calculateRentalPrice({ rentalType: RENTAL_TYPES.HARIAN, roomType: ROOM_TYPES.KIPAS, duration: 2, occupants: 2 });
    assert.equal(kipas2.totalPrice, 250000); // (75.000 * 2) + (1 * 50.000 * 2)

    const ac3 = calculateRentalPrice({ rentalType: RENTAL_TYPES.HARIAN, roomType: ROOM_TYPES.AC, duration: 3, occupants: 2 });
    assert.equal(ac3.totalPrice, 700000); // (150.000 * 2) + (2 * 100.000 * 2)
  });

  it('menghitung tarif bulanan Kipas & AC (1 vs 2 orang) dengan benar', () => {
    const kipas = calculateRentalPrice({ rentalType: RENTAL_TYPES.BULANAN, roomType: ROOM_TYPES.KIPAS, duration: 2, occupants: 2 });
    assert.equal(kipas.totalPrice, 800000);

    const ac1 = calculateRentalPrice({ rentalType: RENTAL_TYPES.BULANAN, roomType: ROOM_TYPES.AC, duration: 1, occupants: 1 });
    assert.equal(ac1.totalPrice, 1000000);

    const ac2 = calculateRentalPrice({ rentalType: RENTAL_TYPES.BULANAN, roomType: ROOM_TYPES.AC, duration: 1, occupants: 2 });
    assert.equal(ac2.totalPrice, 1200000);
  });

  it('menolak jumlah penghuni lebih dari 2 orang per kamar', () => {
    assert.throws(() => {
      calculateRentalPrice({ rentalType: RENTAL_TYPES.HARIAN, roomType: ROOM_TYPES.AC, duration: 1, occupants: 3 });
    }, /1 sampai 2 orang/);
  });
});

describe('Alur Check-in & Check-out Harian', () => {
  it('menjalankan alur lengkap: Scan QR -> Reservasi -> Bayar -> Verifikasi & PIN -> Check-in -> Check-out -> OB -> Siap', () => {
    const store = createMemoryStore();
    const { qrToken } = scanReceptionQr();

    const reservation = createReservation(store, {
      qrToken,
      rentalType: RENTAL_TYPES.HARIAN,
      roomId: 'A-105',
      residentName: 'Siti Aminah',
      phone: '08123456789',
      identityNumber: '3273011122334455',
      occupants: 1,
      checkInDate: '2026-11-30',
      checkOutDate: '2026-12-01',
    });

    assert.equal(reservation.totalPrice, 75000);
    assert.equal(reservation.smartDoorPin, null);

    // Tidak bisa check-in sebelum pembayaran terverifikasi
    assert.throws(() => checkInWithPin(store, reservation.id, '123456'), /Pembayaran harus diverifikasi/);

    const { payment } = submitPayment(store, { reservationId: reservation.id });
    assert.equal(payment.status, PAYMENT_STATUS.MENUNGGU_VERIFIKASI);

    const verified = verifyPayment(store, payment.id, { approved: true });
    assert.equal(verified.reservation.paymentStatus, PAYMENT_STATUS.TERVERIFIKASI);
    assert.match(verified.reservation.smartDoorPin, /^\d{6}$/);

    const checkedIn = checkInWithPin(store, reservation.id, verified.reservation.smartDoorPin);
    assert.equal(checkedIn.status, RESERVATION_STATUS.CHECKED_IN);

    const { obTask } = requestDailyCheckout(store, reservation.id);
    assert.equal(obTask.status, 'belum_dikerjakan');

    startObTask(store, obTask.id);
    const done = completeObTask(store, obTask.id, { checklist: { inventaris: true, fasilitas: true, kebersihan: true } });

    assert.equal(done.reservation.status, RESERVATION_STATUS.SELESAI);
    assert.equal(done.room.status, ROOM_STATUS.TERSEDIA);
  });
});

describe('Alur Check-in & Check-out Bulanan', () => {
  it('memvalidasi pemberitahuan keluar 14-30 hari, pemeriksaan OB, penyelesaian tagihan, dan status tidak aktif', () => {
    const store = createMemoryStore();
    const { qrToken } = scanReceptionQr();

    const reservation = createReservation(store, {
      qrToken,
      rentalType: RENTAL_TYPES.BULANAN,
      roomId: 'A-106',
      residentName: 'Dian Pratama',
      phone: '081355566677',
      identityNumber: '3273019988776655',
      occupants: 1,
      checkInDate: '2026-11-01',
      durationMonths: 1,
    });

    const { payment } = submitPayment(store, { reservationId: reservation.id });
    const { reservation: readyRes } = verifyPayment(store, payment.id, { approved: true });
    checkInWithPin(store, reservation.id, readyRes.smartDoorPin);

    // Notice kurang dari 14 hari harus ditolak
    assert.throws(() => {
      requestMonthlyCheckout(store, reservation.id, {
        noticeDate: '2026-11-25',
        plannedCheckoutDate: '2026-11-30',
      });
    }, /14–30 hari/);

    // Notice 20 hari diterima
    const { obTask } = requestMonthlyCheckout(store, reservation.id, {
      noticeDate: '2026-11-10',
      plannedCheckoutDate: '2026-11-30',
    });

    startObTask(store, obTask.id);
    const inspected = completeObTask(store, obTask.id, { damageFee: 50000, notes: 'Ganti kunci lemari' });
    assert.equal(inspected.reservation.status, RESERVATION_STATUS.PENYELESAIAN_TAGIHAN);
    assert.equal(inspected.reservation.extraCharges, 50000);

    const settled = settleMonthlyBilling(store, reservation.id);
    assert.equal(settled.reservation.status, RESERVATION_STATUS.SELESAI);
    assert.equal(settled.resident.isActive, false);
    assert.equal(settled.room.status, ROOM_STATUS.TERSEDIA);
  });
});
