import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import QRCode from 'qrcode-terminal';
import { useSupabaseAuthState } from './auth-state';
import { processarMensagemRecebida } from './message-handler';

const logger = pino({ level: 'silent' });

let sock: ReturnType<typeof makeWASocket> | null = null;
let tentativasReconexao = 0;
const MAX_TENTATIVAS = 10;

export function getSocket() {
  return sock;
}

export async function iniciarConexaoWhatsApp(): Promise<void> {
  const { state, saveCreds } = await useSupabaseAuthState();
  const { version } = await fetchLatestBaileysVersion();

  console.log(`[WA] Iniciando conexão — Baileys v${version.join('.')}`);

  sock = makeWASocket({
    version,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    printQRInTerminal: false,
    logger,
    generateHighQualityLinkPreview: false,
    markOnlineOnConnect: true,
  });

  // ----- EVENTOS -----

  // QR Code para parear
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('\n[WA] ========================================');
      console.log('[WA] Escaneie o QR Code abaixo no WhatsApp:');
      console.log('[WA] ========================================\n');
      QRCode.generate(qr, { small: true });
      tentativasReconexao = 0;
    }

    if (connection === 'open') {
      console.log('[WA] Conectado ao WhatsApp com sucesso!');
      tentativasReconexao = 0;
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
      const deslogado = statusCode === DisconnectReason.loggedOut;

      console.log(
        `[WA] Conexão fechada. Código: ${statusCode}. ` +
        `Deslogado: ${deslogado}. Tentativa: ${tentativasReconexao + 1}/${MAX_TENTATIVAS}`
      );

      if (deslogado) {
        console.error(
          '[WA] Sessão deslogada pelo usuário. ' +
          'Limpe a tabela whatsapp_sessao e reinicie para parear novamente.'
        );
        return;
      }

      if (tentativasReconexao < MAX_TENTATIVAS) {
        tentativasReconexao++;
        const delay = Math.min(tentativasReconexao * 2000, 30000);
        console.log(`[WA] Reconectando em ${delay / 1000}s...`);
        setTimeout(() => iniciarConexaoWhatsApp(), delay);
      } else {
        console.error('[WA] Máximo de tentativas atingido. Reinicie o serviço manualmente.');
      }
    }
  });

  // Persistir credenciais a cada atualização
  sock.ev.on('creds.update', saveCreds);

  // Processar mensagens recebidas
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      await processarMensagemRecebida(msg);
    }
  });
}
