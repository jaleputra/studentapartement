import { Router } from 'express';
import {
  requestDailyCheckout,
  requestMonthlyCheckout,
  sendCheckoutReminder,
  settleMonthlyBilling,
} from '../services/checkoutService.js';

export function createCheckoutRouter(store) {
  const router = Router();

  router.post('/:reservationId/reminder', async (req, res, next) => {
    try {
      const reservation = sendCheckoutReminder(store, req.params.reservationId);
      if (typeof store.flush === 'function') await store.flush();
      res.json({ reservation });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/:reservationId/daily', async (req, res, next) => {
    try {
      const result = requestDailyCheckout(store, req.params.reservationId, req.body || {});
      if (typeof store.flush === 'function') await store.flush();
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/:reservationId/monthly', async (req, res, next) => {
    try {
      const result = requestMonthlyCheckout(store, req.params.reservationId, req.body);
      if (typeof store.flush === 'function') await store.flush();
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/:reservationId/settle', async (req, res, next) => {
    try {
      const result = settleMonthlyBilling(store, req.params.reservationId, req.body);
      if (typeof store.flush === 'function') await store.flush();
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  return router;
}
