import { Router } from 'express';
import { isSupabaseConfigured, supabase } from '../config/supabase.js';

const SUPER_ADMIN_EMAIL = 'jaleputra69@gmail.com';
const ALLOWED_ROLES = ['super_admin', 'admin', 'ob', 'customer'];
const SUPER_ADMIN_ASSIGNABLE = ['admin', 'ob', 'customer'];
const ADMIN_ASSIGNABLE = ['ob', 'customer'];

// Fallback in-memory jika tabel profiles belum tersedia di Supabase
const localProfiles = new Map();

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
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      '';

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
  // - Super Admin dapat mengubah Customer/Admin/OB (tidak bisa mengubah Super Admin)
  // - Admin dapat mengubah Customer <-> OB (tidak bisa mengubah Super Admin/Admin atau menjadikan Customer sebagai Admin)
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
        if (target.role === 'admin') {
          const err = new Error('Admin tidak dapat mengubah role sesama Admin.');
          err.status = 403;
          throw err;
        }
        if (!ADMIN_ASSIGNABLE.includes(role)) {
          const err = new Error('Admin hanya dapat mengatur role OB atau Customer (tidak dapat menjadikan Admin).');
          err.status = 403;
          throw err;
        }
      } else if (!SUPER_ADMIN_ASSIGNABLE.includes(role)) {
        const err = new Error('Role yang dapat diatur hanya "admin", "ob", atau "customer".');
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

        if (!error && data) {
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
