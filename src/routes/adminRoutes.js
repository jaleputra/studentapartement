import { Router } from 'express';
import {
  createExpense,
  createResident,
  createRoom,
  deleteExpense,
  deleteResident,
  deleteRoom,
  updateDormSettings,
  updateFloorRooms,
  updateResident,
  updateRoom,
} from '../services/crudService.js';
import { getAdminDashboard } from '../services/dashboardService.js';

async function flushIfSupported(store) {
  if (typeof store.flush === 'function') {
    await store.flush();
  }
}

export function createAdminRouter(store) {
  const router = Router();

  router.get('/supabase-status', (_req, res) => {
    res.json(
      store.status || {
        configured: false,
        connected: false,
        tablesReady: false,
        error: 'Menggunakan penyimpanan lokal JSON.',
      },
    );
  });

  router.get('/dorm-settings', (_req, res) => {
    res.json({ dormSettings: store.data.dormSettings });
  });

  router.put('/dorm-settings', async (req, res, next) => {
    try {
      const result = updateDormSettings(store, req.body);
      await flushIfSupported(store);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.get('/dashboard', (_req, res) => {
    res.json(getAdminDashboard(store));
  });

  router.get('/residents', (_req, res) => {
    res.json({ residents: store.data.residents });
  });

  router.post('/rooms', async (req, res, next) => {
    try {
      const room = createRoom(store, req.body);
      await flushIfSupported(store);
      res.status(201).json({ room });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.put('/rooms/:id', async (req, res, next) => {
    try {
      const room = updateRoom(store, req.params.id, req.body);
      await flushIfSupported(store);
      res.json({ room });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.put('/floors/:floor', async (req, res, next) => {
    try {
      const result = updateFloorRooms(store, req.params.floor, req.body);
      await flushIfSupported(store);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.delete('/rooms/:id', async (req, res, next) => {
    try {
      const result = deleteRoom(store, req.params.id);
      await flushIfSupported(store);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/residents', async (req, res, next) => {
    try {
      const resident = createResident(store, req.body);
      await flushIfSupported(store);
      res.status(201).json({ resident });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.put('/residents/:id', async (req, res, next) => {
    try {
      const resident = updateResident(store, req.params.id, req.body);
      await flushIfSupported(store);
      res.json({ resident });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.delete('/residents/:id', async (req, res, next) => {
    try {
      const result = deleteResident(store, req.params.id);
      await flushIfSupported(store);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.get('/expenses', (_req, res) => {
    res.json({ expenses: store.data.expenses || [] });
  });

  router.post('/expenses', async (req, res, next) => {
    try {
      const expense = createExpense(store, req.body);
      await flushIfSupported(store);
      res.status(201).json({ expense });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.delete('/expenses/:id', async (req, res, next) => {
    try {
      const result = deleteExpense(store, req.params.id);
      await flushIfSupported(store);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/reset-demo', async (_req, res, next) => {
    try {
      const data = typeof store.resetAsync === 'function' ? await store.resetAsync() : store.reset();
      res.json({ message: 'Data demo berhasil direset.', data });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
