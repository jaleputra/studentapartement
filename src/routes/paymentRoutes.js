import { Router } from 'express';
import { submitPayment, verifyPayment } from '../services/paymentService.js';

export function createPaymentRouter(store) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ payments: store.data.payments });
  });

  router.post('/', async (req, res, next) => {
    try {
      const result = submitPayment(store, req.body);
      if (typeof store.flush === 'function') await store.flush();
      res.status(201).json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/:id/verify', async (req, res, next) => {
    try {
      const approved = req.body?.approved !== false;
      const actorRole = req.body?.actorRole || null;
      const verifierEmail = req.body?.verifierEmail || '';
      const result = verifyPayment(store, req.params.id, { approved, actorRole, verifierEmail });
      if (typeof store.flush === 'function') await store.flush();
      res.json(result);
    } catch (err) {
      err.status = err.message.includes('Finance') ? 403 : 400;
      next(err);
    }
  });

  return router;
}
