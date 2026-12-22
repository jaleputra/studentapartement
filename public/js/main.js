import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { api } from './api.js';
import { showToast } from './utils.js';
import { renderAdminView } from './views/adminView.js';
import { renderCustomerView, setCustomerTab } from './views/customerView.js';
import { renderFinanceView } from './views/financeView.js';
import { renderLandingView } from './views/landingView.js';
import { renderLoginView } from './views/loginView.js';
import { renderObView } from './views/obView.js';
import { renderProfileView } from './views/profileView.js';
import { renderRoleSettingsView } from './views/roleSettingsView.js';

const rootEl = document.getElementById('app-root');
const publicActionsEl = document.getElementById('public-actions');
const authActionsEl = document.getElementById('auth-actions');
const goLandingBtn = document.getElementById('btn-go-landing');
const topbarBookingBtn = document.getElementById('btn-topbar-booking');
const goAdminLoginBtn = document.getElementById('btn-go-admin-login');
const authPanelBtn = document.getElementById('btn-auth-panel');
const adminRoleSettingsBtn = document.getElementById('btn-admin-role-settings');
const avatarEl = document.getElementById('topbar-avatar');
const userNameEl = document.getElementById('topbar-user-name');
const roleBadgeEl = document.getElementById('topbar-role-badge');

const appState = {
  supabase: null,
  googleEnabled: false,
  session: null,
  profile: null,
  dormSettings: null,
  activeView: 'landing', // landing | customer | login | admin | ob | profile | role-settings
  loginMode: 'admin', // admin | customer
  pendingBookingTab: null,
};

function applyAppLogo(logoUrl) {
  const resolved = logoUrl || '/images/logo-takumi.svg';
  const topbarLogo = document.getElementById('topbar-brand-logo');
  if (topbarLogo && topbarLogo.getAttribute('src') !== resolved) {
    topbarLogo.src = resolved;
  }
  const favicon = document.getElementById('app-favicon');
  if (favicon && favicon.getAttribute('href') !== resolved) {
    if (resolved.startsWith('data:image/png')) {
      favicon.type = 'image/png';
    } else if (resolved.startsWith('data:image/jpeg')) {
      favicon.type = 'image/jpeg';
    } else if (resolved.startsWith('data:image/webp')) {
      favicon.type = 'image/webp';
    } else {
      favicon.type = 'image/svg+xml';
    }
    favicon.href = resolved;
  }
}

const SUPER_ADMIN_EMAIL = 'jaleputra69@gmail.com';

function isSuperAdminEmail(email = '') {
  return String(email).trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

function getEffectiveRole() {
  if (isSuperAdminEmail(appState.session?.user?.email)) {
    return 'super_admin';
  }
  return appState.profile?.role || 'customer';
}

function isAdminOrSuper(role) {
  return role === 'super_admin' || role === 'admin';
}

function isStaffRole(role) {
  return isAdminOrSuper(role) || role === 'finance' || role === 'ob';
}

function updateTopbarUI() {
  const isLoggedIn = Boolean(appState.session);

  publicActionsEl?.classList.toggle('hidden', isLoggedIn);
  authActionsEl?.classList.toggle('hidden', !isLoggedIn);

  if (!isLoggedIn) {
    goLandingBtn?.classList.toggle('hidden', appState.activeView === 'landing');
    topbarBookingBtn?.classList.toggle('hidden', appState.activeView === 'customer');
    goAdminLoginBtn?.classList.toggle('hidden', appState.activeView === 'login');
    return;
  }

  const user = appState.session.user;
  const fullName =
    appState.profile?.fullName ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Pengguna';
  const avatarUrl = appState.profile?.avatarUrl || user?.user_metadata?.avatar_url || '';
  const activeRole = getEffectiveRole();
  const canAccessAdmin = isAdminOrSuper(activeRole);
  const canAccessStaff = isStaffRole(activeRole);
  const roleDisplay =
    activeRole === 'super_admin'
      ? 'SUPER ADMIN'
      : activeRole === 'admin'
        ? 'ADMIN'
        : activeRole === 'finance'
          ? 'FINANCE'
          : activeRole === 'ob'
            ? 'OB'
            : 'CUSTOMER';

  if (authPanelBtn) {
    authPanelBtn.classList.toggle('hidden', appState.activeView !== 'landing');
    authPanelBtn.textContent =
      activeRole === 'ob'
        ? '🧹 Panel OB'
        : activeRole === 'finance'
          ? '💼 Panel Finance'
          : canAccessAdmin
            ? '⚙️ Panel Admin'
            : '🛏️ Dashboard Saya';
  }
  if (adminRoleSettingsBtn) {
    adminRoleSettingsBtn.classList.toggle('hidden', !canAccessAdmin);
    adminRoleSettingsBtn.classList.toggle('active', appState.activeView === 'role-settings');
  }

  if (userNameEl) userNameEl.textContent = fullName;
  if (roleBadgeEl) roleBadgeEl.textContent = roleDisplay;
  if (avatarEl) {
    if (avatarUrl) {
      avatarEl.innerHTML = `<img src="${avatarUrl}" alt="${fullName}" referrerpolicy="no-referrer" />`;
    } else {
      avatarEl.textContent = fullName.slice(0, 2).toUpperCase();
    }
  }
}

async function renderCurrentView() {
  if (!appState.session) {
    if (!['landing', 'customer', 'login'].includes(appState.activeView)) {
      appState.activeView = 'landing';
    }
  } else {
    const userRole = getEffectiveRole();
    if (appState.activeView === 'role-settings' && !isAdminOrSuper(userRole)) {
      appState.activeView = userRole;
    }
  }

  updateTopbarUI();

  try {
    if (appState.activeView === 'landing') {
      const [{ pricing, dormSettings }, { rooms }] = await Promise.all([
        api.getPricing().catch(() => ({ pricing: null, dormSettings: null })),
        api.getRooms().catch(() => ({ rooms: [] })),
      ]);
      if (dormSettings) {
        appState.dormSettings = dormSettings;
        applyAppLogo(dormSettings.logoUrl);
      }

      renderLandingView(rootEl, {
        pricing,
        dormSettings,
        rooms,
        onStartBooking: (tab = 'checkin-harian') => {
          setCustomerTab(tab);
          if (!appState.session) {
            appState.pendingBookingTab = tab;
            appState.loginMode = 'customer';
            appState.activeView = 'login';
            showToast('Silakan daftar / login dengan email terlebih dahulu untuk check-in.', 'info');
          } else {
            appState.activeView = 'customer';
          }
          renderCurrentView();
        },
        onGoAdminLogin: () => {
          if (appState.session) {
            const r = getEffectiveRole();
            appState.activeView = isAdminOrSuper(r) ? 'admin' : r === 'finance' ? 'finance' : r === 'ob' ? 'ob' : 'customer';
          } else {
            appState.loginMode = 'admin';
            appState.activeView = 'login';
          }
          renderCurrentView();
        },
      });
      return;
    }

    if (!appState.session) {
      renderLoginView(rootEl, appState.supabase, {
        mode: appState.loginMode,
        logoUrl: appState.dormSettings?.logoUrl,
        onBackHome: () => {
          appState.activeView = 'landing';
          renderCurrentView();
        },
        onDirectAuthSuccess: async (session, profile) => {
          try {
            localStorage.setItem('takumi_direct_session', JSON.stringify({ session, profile }));
          } catch {
            // Abaikan error storage
          }
          appState.session = session;
          appState.profile = profile;
          const r = getEffectiveRole();
          if (isAdminOrSuper(r)) {
            appState.activeView = 'admin';
          } else if (r === 'finance') {
            appState.activeView = 'finance';
          } else if (r === 'ob') {
            appState.activeView = 'ob';
          } else {
            setCustomerTab(appState.pendingBookingTab || 'dashboard');
            appState.pendingBookingTab = null;
            appState.activeView = 'customer';
          }
          renderCurrentView();
        },
      });
      return;
    }

    const userRole = getEffectiveRole();
    const canAccessAdmin = isAdminOrSuper(userRole);

    if (appState.activeView === 'role-settings') {
      if (!canAccessAdmin) {
        appState.activeView = 'customer-restricted';
      } else {
        await renderRoleSettingsView(rootEl, {
          user: appState.session.user,
          profile: appState.profile,
          onBack: () => {
            appState.activeView = 'admin';
            renderCurrentView();
          },
          onSelfRoleChanged: (savedProfile) => {
            appState.profile = savedProfile;
            appState.activeView = isAdminOrSuper(savedProfile.role) ? 'admin' : 'customer-restricted';
            renderCurrentView();
          },
          onLogoUpdated: (newLogoUrl) => {
            if (!appState.dormSettings) appState.dormSettings = {};
            appState.dormSettings.logoUrl = newLogoUrl;
            applyAppLogo(newLogoUrl);
          },
        });
        return;
      }
    }

    if (appState.activeView === 'profile') {
      await renderProfileView(rootEl, {
        user: appState.session.user,
        profile: appState.profile,
        onBack: () => {
          appState.activeView = canAccessAdmin ? 'admin' : 'landing';
          renderCurrentView();
        },
        onProfileSaved: (savedProfile) => {
          appState.profile = savedProfile;
          appState.activeView = isAdminOrSuper(savedProfile.role) ? 'admin' : 'landing';
          renderCurrentView();
        },
      });
      return;
    }

    if (appState.activeView === 'customer') {
      await renderCustomerView(rootEl, appState.session.user);
      return;
    }

    if (canAccessAdmin) {
      await renderAdminView(rootEl, appState.session.user, appState.profile);
    } else if (userRole === 'finance') {
      await renderFinanceView(rootEl, appState.session.user, appState.profile);
    } else if (userRole === 'ob') {
      await renderObView(rootEl);
    } else {
      await renderCustomerView(rootEl, appState.session.user);
    }
  } catch (err) {
    rootEl.innerHTML = `<div class="card">Gagal memuat tampilan: ${err.message}</div>`;
  }
}

async function syncUserProfile(session, { redirectToRole = false } = {}) {
  if (!session?.user) {
    appState.profile = null;
    return;
  }

  const user = session.user;
  try {
    const res = await api.ensureSessionProfile({
      id: user.id,
      email: user.email,
      fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Pengguna',
      avatarUrl: user.user_metadata?.avatar_url || '',
    });
    appState.profile = res.profile;
    if (redirectToRole) {
      const r = appState.profile?.role;
      if (isAdminOrSuper(r)) {
        appState.activeView = 'admin';
      } else if (r === 'finance') {
        appState.activeView = 'finance';
      } else if (r === 'ob') {
        appState.activeView = 'ob';
      } else {
        setCustomerTab(appState.pendingBookingTab || 'dashboard');
        appState.pendingBookingTab = null;
        appState.activeView = 'customer';
      }
    }
  } catch {
    appState.profile = {
      id: user.id,
      email: user.email,
      fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Pengguna',
      avatarUrl: user.user_metadata?.avatar_url || '',
      role: 'customer',
    };
    if (redirectToRole) {
      appState.activeView = 'customer';
    }
  }
}

document.getElementById('brand-home')?.addEventListener('click', () => {
  appState.activeView = 'landing';
  renderCurrentView();
});

authPanelBtn?.addEventListener('click', () => {
  const r = getEffectiveRole();
  appState.activeView = isAdminOrSuper(r) ? 'admin' : r === 'ob' ? 'ob' : 'customer';
  renderCurrentView();
});

goLandingBtn?.addEventListener('click', () => {
  appState.activeView = 'landing';
  renderCurrentView();
});

topbarBookingBtn?.addEventListener('click', () => {
  setCustomerTab('checkin-harian');
  if (!appState.session) {
    appState.pendingBookingTab = 'checkin-harian';
    appState.loginMode = 'customer';
    appState.activeView = 'login';
    showToast('Silakan daftar / login dengan email terlebih dahulu untuk check-in.', 'info');
  } else {
    appState.activeView = 'customer';
  }
  renderCurrentView();
});

goAdminLoginBtn?.addEventListener('click', () => {
  appState.loginMode = 'admin';
  appState.activeView = 'login';
  renderCurrentView();
});

document.getElementById('btn-profile-settings')?.addEventListener('click', () => {
  appState.activeView = 'profile';
  renderCurrentView();
});

document.getElementById('btn-admin-role-settings')?.addEventListener('click', () => {
  if (!isAdminOrSuper(getEffectiveRole())) {
    showToast('Hanya Admin atau Super Admin yang dapat membuka Pengaturan.', 'error');
    return;
  }
  appState.activeView = 'role-settings';
  renderCurrentView();
});

document.getElementById('btn-logout')?.addEventListener('click', async () => {
  if (appState.supabase) {
    await appState.supabase.auth.signOut().catch(() => {});
  }
  try {
    localStorage.removeItem('takumi_direct_session');
  } catch {
    // Abaikan
  }
  appState.session = null;
  appState.profile = null;
  appState.activeView = 'landing';
  showToast('Anda telah keluar.', 'info');
  renderCurrentView();
});

async function bootstrap() {
  try {
    api.getPricing()
      .then(({ dormSettings }) => {
        if (dormSettings) {
          appState.dormSettings = dormSettings;
          applyAppLogo(dormSettings.logoUrl);
        }
      })
      .catch(() => {});

    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const authError = searchParams.get('error_description') || hashParams.get('error_description');
    const isAuthCallback = Boolean(
      searchParams.get('code') ||
      hashParams.get('access_token') ||
      hashParams.get('type') === 'signup' ||
      searchParams.get('type') === 'signup',
    );
    if (authError) {
      showToast(`Konfirmasi email gagal: ${authError}`, 'error');
      window.history.replaceState({}, '', window.location.pathname);
    }

    const authConfig = await api.getAuthConfig();
    appState.googleEnabled = Boolean(authConfig.googleEnabled);
    if (authConfig.configured && authConfig.supabaseUrl && authConfig.supabaseKey) {
      appState.supabase = createClient(authConfig.supabaseUrl, authConfig.supabaseKey);

      const { data } = await appState.supabase.auth.getSession();
      appState.session = data?.session || null;
      if (!appState.session) {
        try {
          const savedDirect = JSON.parse(localStorage.getItem('takumi_direct_session') || 'null');
          if (savedDirect?.session?.user?.id) {
            appState.session = savedDirect.session;
            appState.profile = savedDirect.profile || null;
          }
        } catch {
          // Abaikan
        }
      }
      if (appState.session) {
        await syncUserProfile(appState.session, { redirectToRole: isAuthCallback });
        if (isAuthCallback) {
          showToast('Email berhasil dikonfirmasi! Selamat datang.', 'success');
          window.history.replaceState({}, '', window.location.pathname);
        }
      }

      appState.supabase.auth.onAuthStateChange(async (event, session) => {
        const prevUserId = appState.session?.user?.id;
        appState.session = session || null;
        if (session && (event === 'SIGNED_IN' || session.user.id !== prevUserId)) {
          await syncUserProfile(session, { redirectToRole: event === 'SIGNED_IN' });
          if (window.location.search.includes('code=') || window.location.hash.includes('access_token=')) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        } else if (!session) {
          appState.profile = null;
          if (!['landing', 'customer', 'login'].includes(appState.activeView)) {
            appState.activeView = 'landing';
          }
        }
        renderCurrentView();
      });
    }
  } catch (err) {
    showToast(`Gagal menginisialisasi auth: ${err.message}`, 'error');
  }

  renderCurrentView();
}

bootstrap();
