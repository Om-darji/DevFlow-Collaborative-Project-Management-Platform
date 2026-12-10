import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { parseClientOrigins } from './config/env.schema.js';
import healthRoutes from './routes/health.routes.js';
import { notFound } from './middleware/not-found.js';
import { errorHandler } from './middleware/error-handler.js';

const apiDocs = {
  name: 'DevFlow API',
  version: '1.0.0',
  basePath: '/api',
  conventions: {
    authentication: 'Public endpoints only in current foundation; JWT auth planned for protected modules.',
    rateLimiting: { scope: '/api', windowMs: 900000, limit: 300, headers: 'draft-7' },
    pagination: 'Not applicable to current single-resource/status endpoints.',
    errorEnvelope: { success: false, message: 'string' }
  },
  endpoints: [
    {
      method: 'GET',
      path: '/',
      auth: 'none',
      description: 'API welcome message',
      requestSchema: null,
      successExample: { success: true, message: 'Welcome to DevFlow API' }
    },
    {
      method: 'GET',
      path: '/api/v1/health',
      auth: 'none',
      description: 'Versioned API health status',
      requestSchema: null,
      successExample: {
        success: true,
        message: 'DevFlow API is running',
        data: { status: 'healthy', timestamp: '2026-01-01T00:00:00.000Z', uptime: 12.34 }
      }
    },
    {
      method: 'GET',
      path: '/api/health',
      auth: 'none',
      description: 'Legacy API health status alias',
      requestSchema: null,
      successExample: {
        success: true,
        message: 'DevFlow API is running',
        data: { status: 'healthy', timestamp: '2026-01-01T00:00:00.000Z', uptime: 12.34 }
      }
    },
    {
      method: 'GET',
      path: '/api/docs',
      auth: 'none',
      description: 'API documentation summary for implemented endpoints',
      requestSchema: null,
      successExample: { success: true, data: { name: 'DevFlow API', version: '1.0.0', basePath: '/api' } }
    }
  ],
  errorExamples: {
    notFound: { status: 404, body: { success: false, message: 'Route not found: GET /api/unknown' } },
    rateLimited: { status: 429, body: 'Too many requests, please try again later.' },
    internalError: { status: 500, body: { success: false, message: 'Internal server error' } }
  }
};

export function createApp({ clientUrl = process.env.CLIENT_URL || 'http://localhost:5173' } = {}) {
  const app = express();
  const allowedOrigins = parseClientOrigins(clientUrl).filter(Boolean);
  const corsOrigin = allowedOrigins.length > 0 ? allowedOrigins : ['http://localhost:5173'];

  app.use(helmet());
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
  app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.get('/', (_req, res) => res.json({ success: true, message: 'Welcome to DevFlow API' }));
  app.get('/api/docs', (_req, res) => res.json({ success: true, data: apiDocs }));
  // Version new API routes under /api/v1 while preserving the legacy health URL.
  app.use('/api/v1/health', healthRoutes);
  app.use('/api/health', healthRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp();
