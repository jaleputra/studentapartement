import { isSupabaseConfigured, supabase } from '../config/supabase.js';
import { createDefaultDormSettings, createDefaultHomeContent, createSeedData, JsonStore } from './store.js';

// ============================================================================
// Mappers: camelCase (App/JS) <-> snake_case (Supabase PostgreSQL)
// ============================================================================

function dormSettingsToDb(s) {
  return {
    id: s.id || 'default',
    dorm_name: s.dormName || 'Student Apartment',
    floors_count: Number(s.floorsCount) || 2,
    rooms_per_floor: Number(s.roomsPerFloor) || 6,
    floor_counts: Array.isArray(s.floorCounts) ? s.floorCounts.map((n) => Math.max(1, Number(n) || 1)) : [6, 6],
    floor_rental_types: Array.isArray(s.floorRentalTypes) ? s.floorRentalTypes : ['harian', 'bulanan'],
    daily_kipas_first_day: Number(s.dailyKipasFirstDay) || 75000,
    daily_kipas_next_day: Number(s.dailyKipasNextDay) || 50000,
    daily_ac_first_day: Number(s.dailyAcFirstDay) || 150000,
    daily_ac_next_day: Number(s.dailyAcNextDay) || 100000,
    monthly_kipas_rate: Number(s.monthlyKipasRate) || 400000,
    monthly_ac_single_rate: Number(s.monthlyAcSingleRate) || 1000000,
    monthly_ac_per_person_rate: Number(s.monthlyAcPerPersonRate) || 600000,
    facilities_kipas: s.facilitiesKipas || '',
    facilities_ac: s.facilitiesAc || '',
    qris_merchant_name: s.qrisMerchantName || 'Student Apartment QRIS',
    qris_image_url: s.qrisImageUrl || '',
    logo_url: s.logoUrl || '/images/logo-takumi.svg',
    hero_image_url: s.heroImageUrl || '/images/hero-apartment.jpg',
    gallery_room_image_url: s.galleryRoomImageUrl || '/images/room-ac.jpg',
    gallery_lounge_image_url: s.galleryLoungeImageUrl || '/images/lounge-study.jpg',
    address: s.address || 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis',
    partners: Array.isArray(s.partners) ? s.partners : [],
    home_content: s.homeContent || createDefaultHomeContent(),
    updated_at: new Date().toISOString(),
  };
}

function dormSettingsFromDb(row) {
  if (!row) return createDefaultDormSettings();
  const floorsCount = Number(row.floors_count) || 2;
  const roomsPerFloor = Number(row.rooms_per_floor) || 6;
  const floorCounts = Array.isArray(row.floor_counts) && row.floor_counts.length
    ? row.floor_counts.map((n) => Math.max(1, Number(n) || 1))
    : Array.from({ length: floorsCount }, () => roomsPerFloor);
  const floorRentalTypes = Array.isArray(row.floor_rental_types) && row.floor_rental_types.length
    ? row.floor_rental_types
    : Array.from({ length: floorsCount }, (_, idx) => (idx === 0 ? 'harian' : 'bulanan'));
  return {
    id: row.id || 'default',
    dormName: row.dorm_name || 'Student Apartment',
    floorsCount,
    roomsPerFloor,
    floorCounts,
    floorRentalTypes,
    dailyKipasFirstDay: Number(row.daily_kipas_first_day) || 75000,
    dailyKipasNextDay: Number(row.daily_kipas_next_day) || 50000,
    dailyAcFirstDay: Number(row.daily_ac_first_day) || 150000,
    dailyAcNextDay: Number(row.daily_ac_next_day) || 100000,
    monthlyKipasRate: Number(row.monthly_kipas_rate) || 400000,
    monthlyAcSingleRate: Number(row.monthly_ac_single_rate) || 1000000,
    monthlyAcPerPersonRate: Number(row.monthly_ac_per_person_rate) || 600000,
    facilitiesKipas: row.facilities_kipas || 'Kipas Angin, Kasur Single, Lemari, Meja Belajar, Wi-Fi',
    facilitiesAc: row.facilities_ac || 'AC, Kasur, Lemari, Meja Belajar, Wi-Fi, Kamar Mandi Dalam',
    qrisMerchantName: row.qris_merchant_name || 'Student Apartment QRIS',
    qrisImageUrl: row.qris_image_url || '',
    logoUrl: row.logo_url || '/images/logo-takumi.svg',
    heroImageUrl: row.hero_image_url || '/images/hero-apartment.jpg',
    galleryRoomImageUrl: row.gallery_room_image_url || '/images/room-ac.jpg',
    galleryLoungeImageUrl: row.gallery_lounge_image_url || '/images/lounge-study.jpg',
    address: row.address || 'Jl. Raya Takumi No. 1, Kawasan Pendidikan & Bisnis',
    partners: Array.isArray(row.partners) ? row.partners : [],
    homeContent: {
      ...createDefaultHomeContent(),
      ...(row.home_content && typeof row.home_content === 'object' ? row.home_content : {}),
    },
  };
}

function roomToDb(r) {
  return {
    id: r.id,
    number: r.number,
    floor: Number(r.floor) || 1,
    type: r.type,
    status: r.status,
    rental_mode: r.rentalMode || 'campuran',
    gender: r.gender || 'campur',
    facilities: r.facilities ?? '',
    custom_daily_price: r.customDailyPrice != null ? Number(r.customDailyPrice) : null,
    custom_daily_next_price: r.customDailyNextPrice != null ? Number(r.customDailyNextPrice) : null,
    custom_monthly_price: r.customMonthlyPrice != null ? Number(r.customMonthlyPrice) : null,
    current_resident_id: r.currentResidentId ?? null,
    updated_at: new Date().toISOString(),
  };
}

function roomFromDb(row) {
  return {
    id: row.id,
    number: row.number,
    floor: Number(row.floor),
    type: row.type,
    status: row.status,
    rentalMode: row.rental_mode || 'campuran',
    gender: row.gender || 'campur',
    facilities: row.facilities ?? '',
    customDailyPrice: row.custom_daily_price != null ? Number(row.custom_daily_price) : null,
    customDailyNextPrice: row.custom_daily_next_price != null ? Number(row.custom_daily_next_price) : null,
    customMonthlyPrice: row.custom_monthly_price != null ? Number(row.custom_monthly_price) : null,
    currentResidentId: row.current_resident_id ?? null,
  };
}

function residentToDb(res) {
  return {
    id: res.id,
    user_id: res.userId || null,
    name: res.name,
    phone: res.phone,
    email: res.email ?? '',
    identity_number: res.identityNumber,
    occupant_category: res.occupantCategory || 'Mahasiswa',
    gender: res.gender || 'putra',
    rental_type: res.rentalType,
    room_id: res.roomId ?? null,
    is_active: Boolean(res.isActive),
    updated_at: new Date().toISOString(),
  };
}

function residentFromDb(row) {
  return {
    id: row.id,
    userId: row.user_id || null,
    name: row.name,
    phone: row.phone,
    email: row.email ?? '',
    identityNumber: row.identity_number,
    occupantCategory: row.occupant_category || 'Mahasiswa',
    gender: row.gender || 'putra',
    rentalType: row.rental_type,
    roomId: row.room_id ?? null,
    isActive: Boolean(row.is_active),
  };
}

function reservationToDb(r) {
  return {
    id: r.id,
    qr_token: r.qrToken ?? null,
    resident_id: r.residentId,
    user_id: r.userId || null,
    user_email: r.userEmail || '',
    resident_name: r.residentName,
    occupant_category: r.occupantCategory || 'Mahasiswa',
    gender: r.gender || 'putra',
    room_id: r.roomId ?? null,
    room_type: r.roomType,
    rental_type: r.rentalType,
    occupants: Number(r.occupants) || 1,
    additional_occupants: Array.isArray(r.additionalOccupants) ? r.additionalOccupants : [],
    check_in_date: r.checkInDate,
    check_out_date: r.checkOutDate,
    check_in_time: r.checkInTime ?? '14:00 WIB',
    check_out_time: r.checkOutTime ?? '12:00 WIB',
    duration_days: Number(r.durationDays) || 0,
    duration_months: Number(r.durationMonths) || 0,
    total_price: Number(r.totalPrice) || 0,
    payment_status: r.paymentStatus,
    status: r.status,
    smart_door_pin: r.smartDoorPin ?? null,
    checkout_reminder_sent: Boolean(r.checkoutReminderSent),
    notice_days_before_checkout: r.noticeDaysBeforeCheckout ?? null,
    extra_charges: Number(r.extraCharges) || 0,
    billing_settled: Boolean(r.billingSettled),
    room_cleaned: Boolean(r.roomCleaned),
    checkout_scope: r.checkoutScope || 'all',
    checked_out_guests: Array.isArray(r.checkedOutGuests) ? r.checkedOutGuests : [],
    cancel_reason: r.cancelReason ?? null,
    checked_in_at: r.checkedInAt ?? null,
    checkout_requested_at: r.checkoutRequestedAt ?? null,
    checked_out_at: r.checkedOutAt ?? null,
    created_at: r.createdAt || new Date().toISOString(),
  };
}

function reservationFromDb(row) {
  return {
    id: row.id,
    qrToken: row.qr_token ?? null,
    residentId: row.resident_id,
    userId: row.user_id || null,
    userEmail: row.user_email || '',
    residentName: row.resident_name,
    occupantCategory: row.occupant_category || 'Mahasiswa',
    gender: row.gender || 'putra',
    roomId: row.room_id ?? null,
    roomType: row.room_type,
    rentalType: row.rental_type,
    occupants: Number(row.occupants) || 1,
    additionalOccupants: Array.isArray(row.additional_occupants) ? row.additional_occupants : [],
    checkInDate: row.check_in_date,
    checkOutDate: row.check_out_date,
    checkInTime: row.check_in_time ?? '14:00 WIB',
    checkOutTime: row.check_out_time ?? '12:00 WIB',
    durationDays: Number(row.duration_days) || 0,
    durationMonths: Number(row.duration_months) || 0,
    totalPrice: Number(row.total_price) || 0,
    paymentStatus: row.payment_status,
    status: row.status,
    smartDoorPin: row.smart_door_pin ?? null,
    checkoutReminderSent: Boolean(row.checkout_reminder_sent),
    noticeDaysBeforeCheckout: row.notice_days_before_checkout ?? null,
    extraCharges: Number(row.extra_charges) || 0,
    billingSettled: Boolean(row.billing_settled),
    roomCleaned: Boolean(row.room_cleaned),
    checkoutScope: row.checkout_scope || 'all',
    checkedOutGuests: Array.isArray(row.checked_out_guests) ? row.checked_out_guests : [],
    ...(row.cancel_reason ? { cancelReason: row.cancel_reason } : {}),
    ...(row.checked_in_at ? { checkedInAt: row.checked_in_at } : {}),
    ...(row.checkout_requested_at ? { checkoutRequestedAt: row.checkout_requested_at } : {}),
    ...(row.checked_out_at ? { checkedOutAt: row.checked_out_at } : {}),
    createdAt: row.created_at,
  };
}

function paymentToDb(p) {
  return {
    id: p.id,
    reservation_id: p.reservationId,
    resident_name: p.residentName,
    room_id: p.roomId ?? null,
    amount: Number(p.amount) || 0,
    method: p.method ?? 'QRIS / Transfer Bank',
    status: p.status,
    proof_url: p.proofUrl ?? '',
    proof_name: p.proofName ?? '',
    verified_by: p.verifiedBy ?? '',
    paid_at: p.paidAt || new Date().toISOString(),
    verified_at: p.verifiedAt ?? null,
  };
}

function paymentFromDb(row) {
  return {
    id: row.id,
    reservationId: row.reservation_id,
    residentName: row.resident_name,
    roomId: row.room_id ?? null,
    amount: Number(row.amount) || 0,
    method: row.method,
    status: row.status,
    proofUrl: row.proof_url || '',
    proofName: row.proof_name || '',
    verifiedBy: row.verified_by || '',
    paidAt: row.paid_at,
    verifiedAt: row.verified_at ?? null,
  };
}

function obTaskToDb(t) {
  return {
    id: t.id,
    room_id: t.roomId,
    reservation_id: t.reservationId ?? null,
    rental_type: t.rentalType ?? 'harian',
    type: t.type,
    checkout_scope: t.checkoutScope ?? 'all',
    title: t.title,
    description: t.description ?? '',
    status: t.status,
    checklist: t.checklist ?? { inventaris: false, fasilitas: false, kebersihan: false },
    damage_fee: Number(t.damageFee) || 0,
    notes: t.notes ?? '',
    started_at: t.startedAt ?? null,
    completed_at: t.completedAt ?? null,
    created_at: t.createdAt || new Date().toISOString(),
  };
}

function obTaskFromDb(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    reservationId: row.reservation_id ?? null,
    rentalType: row.rental_type,
    type: row.type,
    checkoutScope: row.checkout_scope || 'all',
    title: row.title,
    description: row.description ?? '',
    status: row.status,
    checklist: row.checklist ?? { inventaris: false, fasilitas: false, kebersihan: false },
    damageFee: Number(row.damage_fee) || 0,
    notes: row.notes ?? '',
    ...(row.started_at ? { startedAt: row.started_at } : {}),
    ...(row.completed_at ? { completedAt: row.completed_at } : {}),
    createdAt: row.created_at,
  };
}

function activityToDb(a) {
  return {
    id: a.id,
    room_id: a.roomId,
    action: a.action,
    time: a.time,
    category: a.category ?? 'info',
  };
}

function activityFromDb(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    action: row.action,
    time: row.time,
    category: row.category,
  };
}

function expenseToDb(e) {
  return {
    id: e.id,
    title: e.title,
    category: e.category || 'Operasional',
    amount: Number(e.amount) || 0,
    expense_date: e.expenseDate,
    notes: e.notes || '',
    proof_name: e.proofName || '',
    proof_url: e.proofUrl || '',
    created_by: e.createdBy || '',
    created_at: e.createdAt || new Date().toISOString(),
  };
}

function expenseFromDb(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category || 'Operasional',
    amount: Number(row.amount) || 0,
    expenseDate: row.expense_date,
    notes: row.notes || '',
    proofName: row.proof_name || '',
    proofUrl: row.proof_url || '',
    createdBy: row.created_by || '',
    createdAt: row.created_at,
  };
}

// ============================================================================
// SupabaseStore: Menjaga kompatibilitas sinkron dengan JsonStore + sync ke Supabase
// ============================================================================

export class SupabaseStore extends JsonStore {
  constructor() {
    super();
    this.syncQueue = Promise.resolve();
    this._lastLoadedAt = 0;
    this._isSyncing = false;
    this._refreshPromise = null;
    this._syncedState = null;
    this.status = {
      configured: isSupabaseConfigured,
      connected: false,
      tablesReady: false,
      lastSyncedAt: null,
      error: isSupabaseConfigured ? null : 'Variabel environment Supabase belum diatur.',
    };
  }

  async init() {
    if (!isSupabaseConfigured || !supabase) {
      return this.status;
    }

    try {
      const [roomsRes, residentsRes, reservationsRes, paymentsRes, obRes, actRes, settingsRes, expRes] = await Promise.all([
        supabase.from('rooms').select('*').order('id', { ascending: true }),
        supabase.from('residents').select('*').order('id', { ascending: true }),
        supabase.from('reservations').select('*').order('created_at', { ascending: false }),
        supabase.from('payments').select('*').order('paid_at', { ascending: false }),
        supabase.from('ob_tasks').select('*').order('created_at', { ascending: false }),
        supabase.from('activities').select('*').order('created_at', { ascending: false }).limit(25),
        supabase.from('dorm_settings').select('*').eq('id', 'default').maybeSingle(),
        supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
      ]);

      const loadedDormSettings = !settingsRes.error && settingsRes.data
        ? dormSettingsFromDb(settingsRes.data)
        : (this.data?.dormSettings || createDefaultDormSettings());

      const loadedExpenses = !expRes.error && Array.isArray(expRes.data)
        ? expRes.data.map(expenseFromDb)
        : (this.data?.expenses || []);

      const firstError =
        roomsRes.error ||
        residentsRes.error ||
        reservationsRes.error ||
        paymentsRes.error ||
        obRes.error ||
        actRes.error;

      if (firstError) {
        this.status = {
          configured: true,
          connected: false,
          tablesReady: false,
          lastSyncedAt: null,
          error: firstError.message,
        };
        console.warn('[Supabase] Gagal memuat tabel:', firstError.message);
        console.warn('[Supabase] Pastikan sudah menjalankan SQL di supabase/schema.sql. Menggunakan fallback lokal sementara.');
        return this.status;
      }

      const isEmpty =
        roomsRes.data.length === 0 &&
        residentsRes.data.length === 0 &&
        reservationsRes.data.length === 0;

      if (isEmpty) {
        const hasLocalData =
          (this.data?.rooms?.length || 0) > 0 ||
          (this.data?.residents?.length || 0) > 0 ||
          (this.data?.reservations?.length || 0) > 0;
        if (hasLocalData) {
          this.data.dormSettings = loadedDormSettings || this.data.dormSettings || createDefaultDormSettings();
          await this.pushAllToSupabase(this.data, { forceFull: true });
          console.log(`[Supabase] Menyinkronkan ${this.data.rooms.length} kamar lokal ke Supabase.`);
        } else {
          const empty = createSeedData();
          empty.dormSettings = loadedDormSettings;
          empty.expenses = loadedExpenses;
          super.save(empty);
          this._recordSyncedState(empty);
          console.log('[Supabase] Terhubung! Database kosong dan siap digunakan dengan data real.');
        }
      } else {
        const loaded = {
          dormSettings: loadedDormSettings,
          rooms: roomsRes.data.map(roomFromDb),
          residents: residentsRes.data.map(residentFromDb),
          reservations: reservationsRes.data.map(reservationFromDb),
          payments: paymentsRes.data.map(paymentFromDb),
          obTasks: obRes.data.map(obTaskFromDb),
          activities: actRes.data.map(activityFromDb),
          expenses: loadedExpenses,
        };
        super.save(loaded);
        this._recordSyncedState(loaded);
        console.log(`[Supabase] Terhubung! Memuat ${loaded.rooms.length} kamar, ${loaded.residents.length} penghuni, ${loaded.reservations.length} reservasi.`);
      }

      this._lastLoadedAt = Date.now();
      this.status = {
        configured: true,
        connected: true,
        tablesReady: true,
        lastSyncedAt: new Date().toISOString(),
        error: null,
      };
    } catch (err) {
      this.status = {
        configured: true,
        connected: false,
        tablesReady: false,
        lastSyncedAt: null,
        error: err.message,
      };
      console.warn('[Supabase] Koneksi error:', err.message);
    }

    return this.status;
  }

  async ensureInitialized() {
    if (!this._initPromise) {
      this._initPromise = this.init().catch((err) => {
        this._initPromise = null;
        throw err;
      });
    }
    return this._initPromise;
  }

  async refreshIfStale(maxAgeMs = 15000) {
    await this.ensureInitialized();
    if (!isSupabaseConfigured || !supabase || this._isSyncing) {
      return this.status;
    }
    if (Date.now() - this._lastLoadedAt <= maxAgeMs) {
      return this.status;
    }
    if (!this._refreshPromise) {
      this._refreshPromise = (async () => {
        try {
          await this.syncQueue;
          return await this.init();
        } finally {
          this._refreshPromise = null;
        }
      })();
    }
    return this._refreshPromise;
  }

  save(nextData = this.data) {
    super.save(nextData);
    if (this.status.tablesReady && supabase) {
      const snapshot = structuredClone(this.data);
      this.syncQueue = this.syncQueue
        .then(async () => {
          this._isSyncing = true;
          try {
            await this.pushAllToSupabase(snapshot);
            this._lastLoadedAt = Date.now();
          } finally {
            this._isSyncing = false;
          }
        })
        .catch((err) => {
          this.status.error = err.message;
          console.error('[Supabase] Gagal sinkronisasi:', err.message);
        });
    }
  }

  async flush() {
    await this.syncQueue;
    return this.status;
  }

  _serializeRows(rows = []) {
    const map = new Map();
    for (const row of rows) {
      if (row && row.id !== undefined) {
        map.set(row.id, JSON.stringify(row));
      }
    }
    return map;
  }

  _recordSyncedState(snapshot) {
    this._syncedState = {
      dormSettings: snapshot.dormSettings ? JSON.stringify(snapshot.dormSettings) : '',
      rooms: this._serializeRows(snapshot.rooms),
      residents: this._serializeRows(snapshot.residents),
      reservations: this._serializeRows(snapshot.reservations),
      payments: this._serializeRows(snapshot.payments),
      obTasks: this._serializeRows(snapshot.obTasks),
      activities: this._serializeRows(snapshot.activities),
      expenses: this._serializeRows(snapshot.expenses),
    };
  }

  async resetAsync() {
    const seed = createSeedData();
    super.save(seed);
    if (this.status.tablesReady && supabase) {
      await this.flush();
      await this.pushAllToSupabase(seed, { forceFull: true });
    }
    return this.data;
  }

  async upsertWithColumnFallback(table, rows) {
    let payload = Array.isArray(rows) ? rows.map((r) => ({ ...r })) : { ...rows };
    for (let attempt = 0; attempt < 15; attempt++) {
      const { error } = await supabase.from(table).upsert(payload, { onConflict: 'id' });
      if (!error) return null;
      const match = error.message.match(/Could not find the '([^']+)' column/);
      if (match) {
        const missingCol = match[1];
        if (Array.isArray(payload)) {
          payload = payload.map((row) => {
            const copy = { ...row };
            delete copy[missingCol];
            return copy;
          });
        } else {
          delete payload[missingCol];
        }
        continue;
      }
      return error;
    }
    return { message: `Terlalu banyak kolom tidak ditemukan pada tabel ${table}` };
  }

  async syncTable(table, stateKey, rows, toDbFn, { forceFull = false } = {}) {
    const prevMap = !forceFull && this._syncedState ? this._syncedState[stateKey] : null;
    if (prevMap) {
      const changed = [];
      const keepIds = new Set();
      for (const row of rows) {
        keepIds.add(row.id);
        const serialized = JSON.stringify(row);
        if (prevMap.get(row.id) !== serialized) {
          changed.push(row);
        }
      }
      const toDelete = [];
      for (const oldId of prevMap.keys()) {
        if (!keepIds.has(oldId)) {
          toDelete.push(oldId);
        }
      }

      if (changed.length === 0 && toDelete.length === 0) {
        return;
      }

      if (changed.length > 0) {
        const mapped = changed.map(toDbFn);
        const upsertErr = await this.upsertWithColumnFallback(table, mapped);
        if (upsertErr) throw new Error(`[${table}] upsert: ${upsertErr.message}`);
      }
      if (toDelete.length > 0) {
        const { error: delErr } = await supabase.from(table).delete().in('id', toDelete);
        if (delErr) throw new Error(`[${table}] delete: ${delErr.message}`);
      }
      return;
    }

    const mapped = rows.map(toDbFn);
    if (mapped.length > 0) {
      const upsertErr = await this.upsertWithColumnFallback(table, mapped);
      if (upsertErr) throw new Error(`[${table}] upsert: ${upsertErr.message}`);
    }

    // Hapus baris di Supabase yang tidak ada lagi di state lokal
    const { data: existingIds, error: fetchErr } = await supabase.from(table).select('id');
    if (fetchErr) throw new Error(`[${table}] select ids: ${fetchErr.message}`);

    const keepIds = new Set(rows.map((r) => r.id));
    const toDelete = (existingIds || []).map((r) => r.id).filter((id) => !keepIds.has(id));
    if (toDelete.length > 0) {
      const { error: delErr } = await supabase.from(table).delete().in('id', toDelete);
      if (delErr) throw new Error(`[${table}] delete: ${delErr.message}`);
    }
  }

  async pushAllToSupabase(snapshot, { forceFull = false } = {}) {
    if (!supabase) return;
    const prevSettings = !forceFull && this._syncedState ? this._syncedState.dormSettings : null;
    const nextSettingsJson = snapshot.dormSettings ? JSON.stringify(snapshot.dormSettings) : '';

    // Sinkronkan pengaturan asrama hanya jika berubah atau forceFull
    if (snapshot.dormSettings && (forceFull || prevSettings === null || prevSettings !== nextSettingsJson)) {
      const settingsErr = await this.upsertWithColumnFallback('dorm_settings', dormSettingsToDb(snapshot.dormSettings));
      if (settingsErr && !settingsErr.message.includes('dorm_settings')) {
        throw new Error(`[dorm_settings] upsert: ${settingsErr.message}`);
      }
    }

    const opts = { forceFull };
    // Urutan penting untuk foreign key:
    // 1. rooms -> 2. residents -> 3. reservations -> 4. payments & ob_tasks & activities & expenses (paralel)
    await this.syncTable('rooms', 'rooms', snapshot.rooms, roomToDb, opts);
    await this.syncTable('residents', 'residents', snapshot.residents, residentToDb, opts);
    await this.syncTable('reservations', 'reservations', snapshot.reservations, reservationToDb, opts);

    const parallelTasks = [
      this.syncTable('payments', 'payments', snapshot.payments, paymentToDb, opts),
      this.syncTable('ob_tasks', 'obTasks', snapshot.obTasks, obTaskToDb, opts),
      this.syncTable('activities', 'activities', snapshot.activities, activityToDb, opts),
    ];

    if (Array.isArray(snapshot.expenses)) {
      parallelTasks.push(
        this.syncTable('expenses', 'expenses', snapshot.expenses, expenseToDb, opts).catch((err) => {
          if (!err.message.includes('expenses')) throw err;
        }),
      );
    }

    await Promise.all(parallelTasks);
    this._recordSyncedState(snapshot);

    this.status.connected = true;
    this.status.lastSyncedAt = new Date().toISOString();
    this.status.error = null;
  }
}

export const supabaseStore = new SupabaseStore();
