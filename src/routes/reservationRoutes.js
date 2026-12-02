import { Router } from 'express';
import {
  cancelReservation,
  checkInWithPin,
  createReservation,
  scanReceptionQr,
} from '../services/reservationService.js';

export function createReservationRouter(store) {
  const router = Router();

  router.get('/rooms', (_req, res) => {
    res.json({ rooms: store.data.rooms });
  });

  router.post('/qr/scan', (_req, res) => {
    res.json(scanReceptionQr());
  });

  router.get('/reservations', (req, res) => {
    const userId = String(req.query.userId || '').trim();
    const email = String(req.query.email || '').trim().toLowerCase();
    let list = store.data.reservations;
    if (userId || email) {
      list = list.filter(
        (r) =>
          (userId && r.userId === userId) ||
          (email && String(r.userEmail || '').toLowerCase() === email),
      );
    }
    res.json({ reservations: list });
  });

  router.post('/reservations', async (req, res, next) => {
    try {
      const reservation = createReservation(store, req.body);
      if (typeof store.flush === 'function') await store.flush();
      res.status(201).json({ reservation });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/reservations/:id/checkin-pin', async (req, res, next) => {
    try {
      const reservation = checkInWithPin(store, req.params.id, req.body.pin);
      if (typeof store.flush === 'function') await store.flush();
      res.json({ reservation, message: 'PIN valid. Akses Smart Door terbuka, selamat beristirahat!' });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/reservations/:id/cancel', async (req, res, next) => {
    try {
      const reservation = cancelReservation(store, req.params.id, req.body?.reason);
      if (typeof store.flush === 'function') await store.flush();
      res.json({ reservation });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  return router;
}
