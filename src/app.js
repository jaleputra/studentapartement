import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { supabaseStore } from './models/supabaseStore.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createCheckoutRouter } from './routes/checkoutRoutes.js';
import { createObRouter } from './routes/obRoutes.js';
import { createPaymentRouter } from './routes/paymentRoutes.js';
import { createPricingRouter } from './routes/pricingRoutes.js';
import { createReservationRouter } from './routes/reservationRoutes.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, '../public');

/**
 * Factory untuk membuat Express app dengan store yang dapat di-inject.
 */
export function createApp(store = supabaseStore) {
  const app = express();

  app.use(express.json({ limit: '10mb' }));
  app.use(express.static(PUBLIC_DIR));

  app.use('/api', async (req, res, next) => {
    try {
      if (req.method === 'GET' && typeof store.refreshIfStale === 'function') {
        await store.refreshIfStale(15000);
      } else if (typeof store.ensureInitialized === 'function') {
        await store.ensureInitialized();
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/pricing', createPricingRouter(store));
  app.use('/api', createReservationRouter(store));
  app.use('/api/payments', createPaymentRouter(store));
  app.use('/api/checkout', createCheckoutRouter(store));
  app.use('/api/ob', createObRouter(store));
  app.use('/api/admin', createAdminRouter(store));

  // Error handler terpusat
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || 'Terjadi kesalahan pada server.',
    });
  });

  return app;
}
