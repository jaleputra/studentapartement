import {
  OB_TASK_STATUS,
  PAYMENT_STATUS,
  RESERVATION_STATUS,
  ROOM_STATUS,
} from '../config/constants.js';

/**
 * Mengambil ringkasan data untuk Dashboard Admin sesuai tampilan infographic:
 * - Penghuni Aktif
 * - Check-in Hari Ini
 * - Check-out Hari Ini
 * - Perlu Pemeriksaan
 * - Aktivitas Terbaru
 * - Status Kamar (Tersedia, Terisi, Maintenance)
 */
export function getAdminDashboard(store) {
  const { rooms, residents, reservations, payments, obTasks, activities, expenses = [] } = store.data;

  const activeResidents = residents.filter((r) => r.isActive).length;
  const checkedInCount = reservations.filter((r) => r.status === RESERVATION_STATUS.CHECKED_IN).length;
  const checkoutInProgress = reservations.filter((r) =>
    [
      RESERVATION_STATUS.PENGAJUAN_CHECKOUT,
      RESERVATION_STATUS.PEMERIKSAAN_OB,
      RESERVATION_STATUS.PENYELESAIAN_TAGIHAN,
    ].includes(r.status)
  ).length;
  const needsInspection = obTasks.filter((t) => t.status !== OB_TASK_STATUS.SELESAI).length;
  const pendingPayments = payments.filter((p) => p.status === PAYMENT_STATUS.MENUNGGU_VERIFIKASI).length;

  const roomStatusSummary = {
    tersedia: rooms.filter((r) => r.status === ROOM_STATUS.TERSEDIA).length,
    terisi: rooms.filter((r) => r.status === ROOM_STATUS.TERISI).length,
    maintenance: rooms.filter((r) => r.status === ROOM_STATUS.MAINTENANCE).length,
    total: rooms.length,
  };

  // Ringkasan Keuangan: Pendapatan (pembayaran terverifikasi) vs Pengeluaran (input admin)
  const verifiedPayments = payments.filter((p) => p.status === PAYMENT_STATUS.TERVERIFIKASI);
  const totalIncome = verifiedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalExpense = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const monthMap = new Map();
  const ensureMonth = (ym) => {
    if (!monthMap.has(ym)) {
      monthMap.set(ym, { month: ym, income: 0, expense: 0 });
    }
    return monthMap.get(ym);
  };

  verifiedPayments.forEach((p) => {
    const dt = (p.verifiedAt || p.paidAt || new Date().toISOString()).slice(0, 7);
    ensureMonth(dt).income += Number(p.amount) || 0;
  });

  expenses.forEach((e) => {
    const dt = (e.expenseDate || e.createdAt || new Date().toISOString()).slice(0, 7);
    ensureMonth(dt).expense += Number(e.amount) || 0;
  });

  if (monthMap.size === 0) {
    ensureMonth(new Date().toISOString().slice(0, 7));
  }

  const monthlySeries = Array.from(monthMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-6);

  return {
    kpis: {
      activeResidents,
      todayCheckIns: checkedInCount,
      todayCheckOuts: checkoutInProgress,
      needsInspection,
      pendingPayments,
    },
    roomStatusSummary,
    financeSummary: {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      monthlySeries,
    },
    recentActivities: activities.slice(0, 8),
  };
}
