/**
 * Utilitas perhitungan tanggal dan waktu check-in / check-out.
 * Aturan: Check-in 14.00 WIB – Check-out 12.00 WIB (besoknya) = 1 hari.
 */

/**
 * Hitung selisih hari antara dua tanggal YYYY-MM-DD.
 * @param {string} startDateStr
 * @param {string} endDateStr
 * @returns {number}
 */
export function diffDays(startDateStr, endDateStr) {
  const start = new Date(`${startDateStr}T00:00:00Z`);
  const end = new Date(`${endDateStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('Format tanggal tidak valid (gunakan YYYY-MM-DD).');
  }
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

/**
 * Tambah sejumlah hari ke tanggal YYYY-MM-DD.
 * @param {string} dateStr
 * @param {number} days
 * @returns {string} YYYY-MM-DD
 */
export function addDays(dateStr, days) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Tambah sejumlah bulan ke tanggal YYYY-MM-DD.
 * @param {string} dateStr
 * @param {number} months
 * @returns {string} YYYY-MM-DD
 */
export function addMonths(dateStr, months) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

/**
 * Format angka ke Rupiah (Rp).
 * @param {number} amount
 * @returns {string}
 */
export function formatRupiah(amount) {
  return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}
