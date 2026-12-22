/**
 * Modul API client untuk berkomunikasi dengan backend Express Student Apartment.
 */
let activeBlockingCount = 0;
let showTimer = null;

function setOverlayVisible(visible, label = 'Memproses...') {
  const overlay = document.getElementById('global-loading-overlay');
  const textEl = document.getElementById('global-loading-text');
  if (!overlay) return;
  if (textEl && label) textEl.textContent = label;
  overlay.classList.toggle('hidden', !visible);
  overlay.setAttribute('aria-hidden', visible ? 'false' : 'true');
}

function beginLoading({ immediate = true, label = 'Memproses...' } = {}) {
  activeBlockingCount += 1;
  if (immediate) {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    setOverlayVisible(true, label);
  } else if (activeBlockingCount === 1 && !showTimer) {
    showTimer = setTimeout(() => {
      showTimer = null;
      if (activeBlockingCount > 0) {
        setOverlayVisible(true, label);
      }
    }, 250);
  }
}

function endLoading() {
  activeBlockingCount = Math.max(0, activeBlockingCount - 1);
  if (activeBlockingCount === 0) {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    setOverlayVisible(false);
  }
}

export async function withLoading(fn, label = 'Memproses...') {
  beginLoading({ immediate: true, label });
  try {
    return await fn();
  } finally {
    endLoading();
  }
}

async function request(url, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD';
  beginLoading({
    immediate: isMutation,
    label: isMutation ? 'Menyimpan perubahan...' : 'Memuat data...',
  });
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request gagal (${res.status})`);
    }
    return data;
  } finally {
    endLoading();
  }
}

export const api = {
  getAuthConfig: () => request('/api/auth/config'),
  directRegister: (payload) =>
    request('/api/auth/direct-register', { method: 'POST', body: JSON.stringify(payload) }),
  directLogin: (payload) =>
    request('/api/auth/direct-login', { method: 'POST', body: JSON.stringify(payload) }),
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
  verifyPayment: (id, approved = true, actorRole = null, verifierEmail = '') =>
    request(`/api/payments/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ approved, actorRole, verifierEmail }),
    }),

  sendCheckoutReminder: (reservationId) =>
    request(`/api/checkout/${reservationId}/reminder`, { method: 'POST' }),
  requestDailyCheckout: (reservationId, payload = {}) =>
    request(`/api/checkout/${reservationId}/daily`, { method: 'POST', body: JSON.stringify(payload) }),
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
