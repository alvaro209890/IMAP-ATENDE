/**
 * Ponto de entrada do backend IMAP Atende.
 *
 * Responsabilidades deste processo:
 * 1. Servidor HTTP mínimo com /health (exigido pelo Render + keep-alive)
 * 2. Bot Baileys: conecta ao WhatsApp, recebe mensagens, classifica e roteia
 * 3. Listener Realtime: detecta mensagens pendentes no Supabase e envia pelo WA
 */
import express from 'express';
import { config } from './config';
import { iniciarConexaoWhatsApp } from './whatsapp/connection';
import { iniciarListenerEnvio } from './whatsapp/sender';

const app = express();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.listen(config.port, () => {
  console.log(`[HTTP] Servidor rodando na porta ${config.port}`);
  console.log(`[HTTP] Health check: http://localhost:${config.port}/health`);

  iniciarConexaoWhatsApp().catch((err) => {
    console.error('[WA] Falha ao iniciar conexão:', err);
  });

  iniciarListenerEnvio();
});
