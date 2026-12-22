import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { isSupabaseConfigured, supabase, supabaseKey, supabaseUrl } from '../config/supabase.js';

const SUPER_ADMIN_EMAIL = 'jaleputra69@gmail.com';
const ALLOWED_ROLES = ['super_admin', 'admin', 'finance', 'ob', 'customer'];
const SUPER_ADMIN_ASSIGNABLE = ['admin', 'finance', 'ob', 'customer'];
const ADMIN_ASSIGNABLE = ['ob', 'customer'];

// Fallback in-memory jika tabel profiles atau kolom password_hash belum tersedia di Supabase
const localProfiles = new Map();
const localPasswordHashes = new Map();

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !String(storedHash).includes(':')) return false;
  const [salt, keyHex] = String(storedHash).split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

async function getRawProfileByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .ilike('email', normalized)
      .maybeSingle();
    if (!error && data) {
      return data;
    }
  }
  for (const p of localProfiles.values()) {
    if (String(p.email || '').trim().toLowerCase() === normalized) {
      return {
        id: p.id,
        email: p.email,
        full_name: p.fullName,
        avatar_url: p.avatarUrl,
        role: p.role,
        phone: p.phone,
        password_hash: localPasswordHashes.get(normalized) || '',
        created_at: p.createdAt,
        updated_at: p.updatedAt,
      };
    }
  }
  return null;
}

async function upsertProfilePayload(payload) {
  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();
    if (!error && data) {
      return data;
    }
    if (error && error.message.includes('password_hash')) {
      const copy = { ...payload };
      delete copy.password_hash;
      const retry = await supabase
        .from('profiles')
        .upsert(copy, { onConflict: 'id' })
        .select()
        .single();
      if (!retry.error && retry.data) {
        return retry.data;
      }
    }
  }
  return payload;
}

function isSuperAdminEmail(email = '') {
  return String(email).trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

function mapDbProfile(row) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url || '',
    role: isSuperAdminEmail(row.email) ? 'super_admin' : row.role,
    phone: row.phone || '',
    updatedBy: row.updated_by || null,
    roleAssignedAt: row.role_assigned_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getProfileById(id) {
  if (supabase) {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (!error) {
      return data ? mapDbProfile(data) : null;
    }
  }
  return localProfiles.get(id) || null;
}

export function createAuthRouter() {
  const router = Router();

  router.get('/config', async (_req, res) => {
    let googleEnabled = false;
    if (supabaseUrl && supabaseKey) {
      try {
        const resp = await fetch(`${supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: supabaseKey },
        });
        if (resp.ok) {
          const settings = await resp.json();
          googleEnabled = Boolean(settings?.external?.google);
        }
      } catch {
        googleEnabled = false;
      }
    }

    res.json({
      configured: isSupabaseConfigured,
      supabaseUrl,
      supabaseKey,
      googleEnabled,
    });
  });

  // Pendaftaran langsung tanpa konfirmasi email (simpan profil ke Supabase)
  router.post('/direct-register', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const fullName = String(req.body?.fullName || '').trim();

      if (!email || !email.includes('@') || password.length < 6) {
        const err = new Error('Isi email yang valid dan password minimal 6 karakter.');
        err.status = 400;
        throw err;
      }

      const existing = await getRawProfileByEmail(email);
      const existingHash = existing?.password_hash || localPasswordHashes.get(email) || '';
      if (existing && existingHash) {
        const err = new Error('Email ini sudah terdaftar. Silakan langsung klik Masuk.');
        err.status = 400;
        throw err;
      }

      const now = new Date().toISOString();
      const id = existing?.id || randomUUID();
      const assignedRole = isSuperAdminEmail(email) ? 'super_admin' : (existing?.role || 'customer');
      const passwordHash = hashPassword(password);
      localPasswordHashes.set(email, passwordHash);

      const payload = {
        id,
        email,
        full_name: fullName || existing?.full_name || email.split('@')[0] || 'Pengguna',
        avatar_url: existing?.avatar_url || '',
        role: assignedRole,
        phone: existing?.phone || '',
        password_hash: passwordHash,
        created_at: existing?.created_at || now,
        updated_at: now,
      };

      const saved = await upsertProfilePayload(payload);
      const mapped = mapDbProfile(saved);
      localProfiles.set(id, mapped);

      return res.status(201).json({
        profile: mapped,
        session: {
          user: {
            id: mapped.id,
            email: mapped.email,
            user_metadata: { full_name: mapped.fullName },
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Login langsung tanpa konfirmasi email untuk akun terdaftar di profiles
  router.post('/direct-login', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        const err = new Error('Email dan password wajib diisi.');
        err.status = 400;
        throw err;
      }

      const existing = await getRawProfileByEmail(email);
      const storedHash = existing?.password_hash || localPasswordHashes.get(email) || '';

      if (!existing || !verifyPassword(password, storedHash)) {
        const err = new Error('Email atau password salah.');
        err.status = 400;
        throw err;
      }

      const mapped = mapDbProfile(existing);
      localProfiles.set(mapped.id, mapped);

      return res.json({
        profile: mapped,
        session: {
          user: {
            id: mapped.id,
            email: mapped.email,
            user_metadata: { full_name: mapped.fullName },
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Ambil atau daftarkan profil saat user login:
  // jaleputra69@gmail.com = super_admin, setiap akun baru lainnya = customer
  router.post('/session-profile', async (req, res, next) => {
    try {
      const { id, email, fullName, avatarUrl } = req.body || {};
      if (!id || !email) {
        const err = new Error('ID dan email pengguna wajib ada.');
        err.status = 400;
        throw err;
      }

      const existing = await getProfileById(id);
      if (existing) {
        if (isSuperAdminEmail(email) && existing.role !== 'super_admin') {
          existing.role = 'super_admin';
          if (supabase) {
            await supabase.from('profiles').update({ role: 'super_admin' }).eq('id', id);
          }
        }
        return res.json({ profile: existing, isNew: false });
      }

      const assignedRole = isSuperAdminEmail(email) ? 'super_admin' : 'customer';
      const now = new Date().toISOString();

      const payload = {
        id,
        email,
        full_name: String(fullName || email.split('@')[0] || 'Pengguna').trim(),
        avatar_url: String(avatarUrl || '').trim(),
        role: assignedRole,
        phone: '',
        created_at: now,
        updated_at: now,
      };

      if (supabase) {
        const { data, error } = await supabase
          .from('profiles')
          .upsert(payload, { onConflict: 'id' })
          .select()
          .single();

        if (!error && data) {
          return res.status(201).json({ profile: mapDbProfile(data), isNew: true });
        }
      }

      const local = mapDbProfile(payload);
      localProfiles.set(id, local);
      return res.status(201).json({ profile: local, isNew: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/profile/:id', async (req, res) => {
    const profile = await getProfileById(req.params.id);
    res.json({ profile });
  });

  // Update profil sendiri (nama & HP untuk semua; perubahan role hanya boleh oleh Super Admin)
  router.put('/profile', async (req, res, next) => {
    try {
      const { id, email, fullName, avatarUrl, role, phone, requesterId } = req.body || {};
      if (!id || !email) {
        const err = new Error('ID dan email pengguna wajib ada.');
        err.status = 400;
        throw err;
      }

      const existing = await getProfileById(id);
      const actor = await getProfileById(requesterId || id);
      const currentRole = isSuperAdminEmail(email) ? 'super_admin' : (existing?.role || 'customer');

      let nextRole = currentRole;
      if (role !== undefined && role !== currentRole) {
        if (!actor || actor.role !== 'super_admin') {
          const err = new Error('Hanya Super Admin yang dapat mengubah role pengguna.');
          err.status = 403;
          throw err;
        }
        if (isSuperAdminEmail(email)) {
          const err = new Error('Role Super Admin tidak dapat diubah.');
          err.status = 403;
          throw err;
        }
        if (!ALLOWED_ROLES.includes(role)) {
          const err = new Error('Role tidak valid.');
          err.status = 400;
          throw err;
        }
        nextRole = role;
      }

      const payload = {
        id,
        email,
        full_name: String(fullName || existing?.fullName || email.split('@')[0] || 'Pengguna').trim(),
        avatar_url: String(avatarUrl ?? existing?.avatarUrl ?? '').trim(),
        role: nextRole,
        phone: String(phone ?? existing?.phone ?? '').trim(),
        updated_at: new Date().toISOString(),
      };

      if (supabase) {
        const { data, error } = await supabase
          .from('profiles')
          .upsert(payload, { onConflict: 'id' })
          .select()
          .single();

        if (!error && data) {
          return res.json({ profile: mapDbProfile(data), source: 'supabase' });
        }
      }

      const local = mapDbProfile({ ...payload, created_at: existing?.createdAt || payload.updated_at });
      localProfiles.set(id, local);
      return res.json({ profile: local, source: 'local' });
    } catch (err) {
      next(err);
    }
  });

  // Daftar semua profil pengguna (khusus Super Admin & Admin)
  router.get('/profiles', async (req, res, next) => {
    try {
      const requesterId = req.query.requesterId;
      const actor = requesterId ? await getProfileById(String(requesterId)) : null;
      if (!actor || !['super_admin', 'admin'].includes(actor.role)) {
        const err = new Error('Akses ditolak. Hanya Admin atau Super Admin yang dapat melihat daftar akun.');
        err.status = 403;
        throw err;
      }

      if (supabase) {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: true });
        if (!error && data) {
          return res.json({ profiles: data.map(mapDbProfile) });
        }
      }

      return res.json({ profiles: Array.from(localProfiles.values()) });
    } catch (err) {
      next(err);
    }
  });

  // Ubah role pengguna tertentu:
  // - Super Admin dapat mengubah Customer/Admin/Finance/OB (tidak bisa mengubah Super Admin)
  // - Admin dapat mengubah Customer <-> OB (tidak bisa mengubah Super Admin/Admin/Finance)
  router.put('/profiles/:targetId/role', async (req, res, next) => {
    try {
      const { requesterId, role } = req.body || {};
      const actor = requesterId ? await getProfileById(String(requesterId)) : null;
      if (!actor || !['super_admin', 'admin'].includes(actor.role)) {
        const err = new Error('Hanya Super Admin atau Admin yang dapat mengatur role pengguna.');
        err.status = 403;
        throw err;
      }

      const target = await getProfileById(req.params.targetId);
      if (!target) {
        const err = new Error('Pengguna tidak ditemukan.');
        err.status = 404;
        throw err;
      }

      if (isSuperAdminEmail(target.email) || target.role === 'super_admin') {
        const err = new Error('Status Super Admin tidak dapat diubah.');
        err.status = 403;
        throw err;
      }

      if (actor.role === 'admin') {
        if (['admin', 'finance'].includes(target.role)) {
          const err = new Error('Admin tidak dapat mengubah role Admin atau Finance.');
          err.status = 403;
          throw err;
        }
        if (!ADMIN_ASSIGNABLE.includes(role)) {
          const err = new Error('Admin hanya dapat mengatur role OB atau Customer (tidak dapat menjadikan Admin atau Finance).');
          err.status = 403;
          throw err;
        }
      } else if (!SUPER_ADMIN_ASSIGNABLE.includes(role)) {
        const err = new Error('Role yang dapat diatur hanya "admin", "finance", "ob", atau "customer".');
        err.status = 400;
        throw err;
      }

      const updatedAt = new Date().toISOString();
      if (supabase) {
        const { data, error } = await supabase
          .from('profiles')
          .update({
            role,
            updated_by: actor.id,
            role_assigned_at: updatedAt,
            updated_at: updatedAt,
          })
          .eq('id', req.params.targetId)
          .select()
          .single();

        if (error) {
          const msg = error.message.includes('profiles_role_check')
            ? 'Database Supabase belum mengizinkan role "finance". Jalankan SQL update constraint profiles_role_check di Supabase SQL Editor terlebih dahulu.'
            : `Gagal menyimpan role ke Supabase: ${error.message}`;
          const err = new Error(msg);
          err.status = 400;
          throw err;
        }

        if (data) {
          return res.json({ profile: mapDbProfile(data) });
        }
      }

      const updated = { ...target, role, updatedBy: actor.id, roleAssignedAt: updatedAt, updatedAt };
      localProfiles.set(target.id, updated);
      return res.json({ profile: updated });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
