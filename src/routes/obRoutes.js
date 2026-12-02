import { Router } from 'express';
import { completeObTask, startObTask } from '../services/obService.js';

export function createObRouter(store) {
  const router = Router();

  router.get('/tasks', (_req, res) => {
    res.json({ tasks: store.data.obTasks });
  });

  router.post('/tasks/:id/start', (req, res, next) => {
    try {
      const task = startObTask(store, req.params.id);
      res.json({ task });
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  router.post('/tasks/:id/complete', (req, res, next) => {
    try {
      const result = completeObTask(store, req.params.id, req.body);
      res.json(result);
    } catch (err) {
      err.status = 400;
      next(err);
    }
  });

  return router;
}
