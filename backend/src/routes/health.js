import express from 'express';
import { recognizer } from '../recognizer.js';

const router = express.Router();

// GET / - service health check
router.get('/', async (req, res) => {
  try {
    const recognizerStatus = await recognizer.health();

    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        backend: { status: 'ok' },
        recognizer: recognizerStatus,
      },
    };

    const statusCode = recognizerStatus.status === 'ok' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error.message,
    });
  }
});

export default router;
