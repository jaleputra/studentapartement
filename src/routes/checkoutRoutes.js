import { Router } from 'express';
import {
  requestDailyCheckout,
  requestMonthlyCheckout,
  sendCheckoutReminder,
  settleMonthlyBilling,
} from '../services/checkoutService.js';

export function createCheckoutRouter(store) {
  const router = Router();

  router.post('/:reservationId/reminder', (req, res, next) => {
    try {
      const reservation = sendCheckoutReminder(store, req.params.reservationId);
      res.json({ reservation });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/:reservationId/daily', (req, res, next) => {
    try {
      const result = requestDailyCheckout(store, req.params.reservationId);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/:reservationId/monthly', (req, res, next) => {
    try {
      const result = requestMonthlyCheckout(store, req.params.reservationId, req.body);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/:reservationId/settle', (req, res, next) => {
    try {
      const result = settleMonthlyBilling(store, req.params.reservationId, req.body);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  return router;
}
