import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type { WhatsAppRules } from './src/types/delivery';
import bootstrapHandler from './api/bootstrap';
import syncHandler from './api/sync';
import authVerifyHandler from './api/auth/verify';
import ordersIndexHandler from './api/orders/index';
import ordersIdHandler from './api/orders/[id]';
import whatsappSendHandler from './api/whatsapp/send';
import {
  fetchLiveSheetSnapshot,
  loadOverlay,
  saveOverlay,
  type ApiRequest,
  type ApiResponse,
} from './api/_runtime';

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

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
  app.listen(port, '0.0.0.0', () => {
    console.log(`Cilegon DO server listening on http://localhost:${port}`);
  });
}

startServer();
