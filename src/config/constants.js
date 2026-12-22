/**
 * Konstanta dan enum status untuk sistem Student Apartment.
 * Seluruh alur mengikuti diagram Check-in & Check-out Harian dan Bulanan.
 */

export const RENTAL_TYPES = Object.freeze({
  HARIAN: 'harian',
  BULANAN: 'bulanan',
});

export const ROOM_TYPES = Object.freeze({
  KIPAS: 'kipas',
  AC: 'ac',
});

export const ROOM_STATUS = Object.freeze({
  TERSEDIA: 'tersedia',
  TERISI: 'terisi',
  MAINTENANCE: 'maintenance',
});

export const PAYMENT_STATUS = Object.freeze({
  BELUM_BAYAR: 'belum_bayar',
  MENUNGGU_VERIFIKASI: 'menunggu_verifikasi',
  TERVERIFIKASI: 'terverifikasi',
  DITOLAK: 'ditolak',
});

export const RESERVATION_STATUS = Object.freeze({
  MENUNGGU_PEMBAYARAN: 'menunggu_pembayaran',
  MENUNGGU_VERIFIKASI: 'menunggu_verifikasi',
  PERSIAPAN_OB: 'persiapan_ob',
  SIAP_CHECKIN: 'siap_checkin',
  CHECKED_IN: 'checked_in',
  PENGAJUAN_CHECKOUT: 'pengajuan_checkout',
  PEMERIKSAAN_OB: 'pemeriksaan_ob',
  PENYELESAIAN_TAGIHAN: 'penyelesaian_tagihan',
  SELESAI: 'selesai',
  DIBATALKAN: 'dibatalkan',
});

export const OB_TASK_TYPES = Object.freeze({
  PEMERIKSAAN_CHECKOUT: 'pemeriksaan_checkout',
  CLEANING_KAMAR: 'cleaning_kamar',
  CLEANING_PERSIAPAN: 'cleaning_persiapan',
});

export const OB_TASK_STATUS = Object.freeze({
  BELUM_DIKERJAKAN: 'belum_dikerjakan',
  DALAM_PROSES: 'dalam_proses',
  SELESAI: 'selesai',
});

export const CHECKIN_RULES = Object.freeze({
  CHECKIN_HOUR: '14:00',
  CHECKOUT_HOUR: '12:00',
  MAX_OCCUPANTS_PER_ROOM: 2,
  MONTHLY_NOTICE_MIN_DAYS: 14,
  MONTHLY_NOTICE_MAX_DAYS: 30,
});
