import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';

function computeBuildSignature(): string {
  const distIndex = path.join(__dirname, 'dist', 'index.html');
  if (fs.existsSync(distIndex)) {
    const content = fs.readFileSync(distIndex);
    return crypto.createHash('sha256').update(content).digest('hex').slice(0, 12);
  }
  const pkgPath = path.join(__dirname, 'package.json');
  const pkgRaw = fs.existsSync(pkgPath) ? fs.readFileSync(pkgPath, 'utf8') : 'dev';
  const bootStamp = process.env.K_REVISION || String(Math.floor(Date.now() / 1000));
  return crypto.createHash('sha256').update(`${pkgRaw}:${bootStamp}`).digest('hex').slice(0, 12);
}

const BUILD_ID = computeBuildSignature();
const BOOTED_AT = new Date().toISOString();

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      name: 'Solis TV',
      buildId: BUILD_ID,
      bootedAt: BOOTED_AT,
      appUrl: process.env.APP_URL || '',
      mode: isProd ? 'production' : 'development',
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Solis TV server listening on http://0.0.0.0:${port} (buildId=${BUILD_ID})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
