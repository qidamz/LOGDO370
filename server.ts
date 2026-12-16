import express from 'express';
import http from 'node:http';
import path from 'path';
import { fileURLToPath } from 'url';
import type { WhatsAppRules } from './src/types/delivery.js';
import bootstrapHandler from './api/bootstrap.js';
import syncHandler from './api/sync.js';
import authVerifyHandler from './api/auth/verify.js';
import ordersIndexHandler from './api/orders/index.js';
import ordersIdHandler from './api/orders/[id].js';
import whatsappSendHandler from './api/whatsapp/send.js';
import {
  fetchLiveSheetSnapshot,
  loadOverlay,
  saveOverlay,
  type ApiRequest,
  type ApiResponse,
} from './api/_runtime.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Warm up live Google Sheet immediately on server boot
  void fetchLiveSheetSnapshot({ cacheMs: 0 });

  app.get('/api/bootstrap', (req, res) =>
    void bootstrapHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
  );
  app.all('/api/sync', (req, res) =>
    void syncHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
  );
  app.post('/api/auth/verify', (req, res) =>
    void authVerifyHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
  );
  app.post('/api/orders', (req, res) =>
    void ordersIndexHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
  );
  app.patch('/api/orders/:id', (req, res) => {
    const apiReq = req as unknown as ApiRequest;
    apiReq.query = { ...(req.query as Record<string, string>), id: req.params.id };
    void ordersIdHandler(apiReq, res as unknown as ApiResponse);
  });
  app.post('/api/whatsapp/send', (req, res) =>
    void whatsappSendHandler(req as unknown as ApiRequest, res as unknown as ApiResponse)
  );
  app.put('/api/whatsapp/rules', (req, res) => {
    const overlay = loadOverlay();
    overlay.rules = {
      ...overlay.rules,
      ...(req.body as Partial<WhatsAppRules>),
    };
    saveOverlay(overlay);
    res.json({ rules: overlay.rules });
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  const hmrEnabled = process.env.DISABLE_HMR !== 'true';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Cilegon DO server listening on http://localhost:${port}`);
  });
}

startServer();
