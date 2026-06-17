import type { Express } from 'express';
import type { Server } from 'http';
import { setupWebSocket } from './ws';

export async function registerRoutes(httpServer: Server, app: Express) {
  setupWebSocket(httpServer);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
}
