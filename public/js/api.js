/**
 * Modul API client untuk berkomunikasi dengan backend Express Student Apartment.
 */
async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request gagal (${res.status})`);
  }
  return data;
}

export const api = {
  getAuthConfig: () => request('/api/auth/config'),
  ensureSessionProfile: (payload) =>
    request('/api/auth/session-profile', { method: 'POST', body: JSON.stringify(payload) }),
  getProfile: (id) => request(`/api/auth/profile/${encodeURIComponent(id)}`),
  saveProfile: (payload) =>
    request('/api/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  listProfiles: (requesterId) =>
    request(`/api/auth/profiles?requesterId=${encodeURIComponent(requesterId)}`),
  updateUserRole: (targetId, requesterId, role) =>
    request(`/api/auth/profiles/${encodeURIComponent(targetId)}/role`, {
      method: 'PUT',
      body: JSON.stringify({ requesterId, role }),
    }),
  getPricing: () => request('/api/pricing'),
  calculatePrice: (payload) =>
    request('/api/pricing/calculate', { method: 'POST', body: JSON.stringify(payload) }),
  getRooms: () => request('/api/rooms'),
  scanQr: () => request('/api/qr/scan', { method: 'POST' }),
  getReservations: (user = null) => {
    if (user && (user.id || user.email)) {
      const qs = new URLSearchParams({
        userId: user.id || '',
        email: user.email || '',
      }).toString();
      return request(`/api/reservations?${qs}`);
    }
    return request('/api/reservations');
  },
  createReservation: (payload) =>
    request('/api/reservations', { method: 'POST', body: JSON.stringify(payload) }),
  checkInWithPin: (id, pin) =>
    request(`/api/reservations/${id}/checkin-pin`, { method: 'POST', body: JSON.stringify({ pin }) }),
  cancelReservation: (id, reason) =>
    request(`/api/reservations/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),

  getPayments: () => request('/api/payments'),
  submitPayment: (payload) =>
    request('/api/payments', { method: 'POST', body: JSON.stringify(payload) }),
  verifyPayment: (id, approved = true) =>
    request(`/api/payments/${id}/verify`, { method: 'POST', body: JSON.stringify({ approved }) }),

  sendCheckoutReminder: (reservationId) =>
    request(`/api/checkout/${reservationId}/reminder`, { method: 'POST' }),
  requestDailyCheckout: (reservationId) =>
    request(`/api/checkout/${reservationId}/daily`, { method: 'POST' }),
  requestMonthlyCheckout: (reservationId, payload) =>
    request(`/api/checkout/${reservationId}/monthly`, { method: 'POST', body: JSON.stringify(payload) }),
  settleMonthlyBilling: (reservationId) =>
    request(`/api/checkout/${reservationId}/settle`, { method: 'POST', body: JSON.stringify({ extraChargesPaid: true }) }),

  getObTasks: () => request('/api/ob/tasks'),
  startObTask: (id) => request(`/api/ob/tasks/${id}/start`, { method: 'POST' }),
  completeObTask: (id, payload) =>
    request(`/api/ob/tasks/${id}/complete`, { method: 'POST', body: JSON.stringify(payload) }),

  getAdminDashboard: () => request('/api/admin/dashboard'),
  getDormSettings: () => request('/api/admin/dorm-settings'),
  saveDormSettings: (payload) =>
    request('/api/admin/dorm-settings', { method: 'PUT', body: JSON.stringify(payload) }),
  getSupabaseStatus: () => request('/api/admin/supabase-status'),
  createRoom: (payload) =>
    request('/api/admin/rooms', { method: 'POST', body: JSON.stringify(payload) }),
  updateRoom: (id, payload) =>
    request(`/api/admin/rooms/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateFloorRooms: (floor, payload) =>
    request(`/api/admin/floors/${encodeURIComponent(floor)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRoom: (id) =>
    request(`/api/admin/rooms/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getResidents: () => request('/api/admin/residents'),
  createResident: (payload) =>
    request('/api/admin/residents', { method: 'POST', body: JSON.stringify(payload) }),
  updateResident: (id, payload) =>
    request(`/api/admin/residents/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteResident: (id) =>
    request(`/api/admin/residents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getExpenses: () => request('/api/admin/expenses'),
  createExpense: (payload) =>
    request('/api/admin/expenses', { method: 'POST', body: JSON.stringify(payload) }),
  deleteExpense: (id) =>
    request(`/api/admin/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  resetDemo: () => request('/api/admin/reset-demo', { method: 'POST' }),
};
