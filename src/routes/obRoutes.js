import { Router } from 'express';
import { completeObTask, startObTask } from '../services/obService.js';

export function createObRouter(store) {
  const router = Router();

  router.get('/tasks', (_req, res) => {
    res.json({ tasks: store.data.obTasks });
  });

  router.post('/tasks/:id/start', async (req, res, next) => {
    try {
      const task = startObTask(store, req.params.id);
      if (typeof store.flush === 'function') await store.flush();
      res.json({ task });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/tasks/:id/complete', async (req, res, next) => {
    try {
      const result = completeObTask(store, req.params.id, req.body);
      if (typeof store.flush === 'function') await store.flush();
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  return router;
}
