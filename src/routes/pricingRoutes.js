import { Router } from 'express';
import { CHECKIN_RULES } from '../config/constants.js';
import { buildPricingConfigFromSettings, calculateRentalPrice } from '../services/pricingService.js';

export function createPricingRouter(store) {
  const router = Router();

  router.get('/', (_req, res) => {
    const dormSettings = store?.data?.dormSettings || null;
    res.json({
      pricing: buildPricingConfigFromSettings(dormSettings),
      dormSettings,
      rules: CHECKIN_RULES,
    });
  });

  router.post('/calculate', (req, res, next) => {
    try {
      const result = calculateRentalPrice({
        ...req.body,
        dormSettings: store?.data?.dormSettings || null,
      });
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  return router;
}
