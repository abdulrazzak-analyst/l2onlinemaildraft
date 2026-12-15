import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { analyzeCustomerQuery, spellcheckTexts } from './src/server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const defaultOrigins = [
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  process.env.APP_URL || '',
].filter(Boolean);

const envOrigins = (process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const allowedOrigins = new Set<string>([...defaultOrigins, ...envOrigins]);

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(
  helmet({
    frameguard: false,
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (allowedOrigins.has(origin) || !isProduction) {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
  })
);

app.use(express.json({ limit: '8kb' }));

app.use(
  '/api/',
  rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  })
);

app.get(['/health', '/api/health'], (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.post('/api/analyze', async (req: Request, res: Response) => {
  const { query, format, wantSteps } = (req.body || {}) as {
    query?: unknown;
    format?: unknown;
    wantSteps?: unknown;
  };

  if (typeof query !== 'string' || !query.trim()) {
    return res.status(400).json({ error: 'QUERY_REQUIRED' });
  }

  if (
    query.length > 7000 ||
    ![1, 2, 3, 4].includes(Number(format)) ||
    typeof wantSteps !== 'boolean'
  ) {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }

  try {
    const result = await analyzeCustomerQuery(query, Number(format), wantSteps);
    return res.json(result);
  } catch (err) {
    // Do not log submitted customer text or phone numbers.
    const errName = err instanceof Error ? err.message : 'Error';
    console.error('Analyze request failed:', errName);
    return res.status(503).json({ error: 'AI_UNAVAILABLE' });
  }
});

app.post('/api/spellcheck', async (req: Request, res: Response) => {
  const { texts } = (req.body || {}) as { texts?: unknown };

  if (
    !Array.isArray(texts) ||
    texts.length > 100 ||
    texts.some((t) => typeof t !== 'string' || t.length > 3000)
  ) {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }

  try {
    const corrected = await spellcheckTexts(texts as string[]);
    return res.json({ texts: corrected });
  } catch (err) {
    const errName = err instanceof Error ? err.message : 'Error';
    console.error('Spellcheck request failed:', errName);
    return res.status(503).json({ error: 'AI_UNAVAILABLE' });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError) {
      return res.status(400).json({ error: 'INVALID_JSON' });
    }
    if (err.message?.includes('CORS')) {
      return res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
    }
    return res.status(500).json({ error: 'SERVER_ERROR' });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Customer Draft Maker listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
