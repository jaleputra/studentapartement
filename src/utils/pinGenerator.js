import { randomInt } from 'node:crypto';

/**
 * Menghasilkan PIN Smart Door 6 digit secara acak dan aman.
 * PIN hanya diberikan setelah pembayaran terverifikasi.
 * @returns {string} PIN 6 digit
 */
export function generateSmartDoorPin() {
  return String(randomInt(100000, 999999));
}
