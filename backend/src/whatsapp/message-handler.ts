/**
 * Handler de mensagens recebidas do WhatsApp.
 * Processa, salva no banco, roteia e responde automaticamente.
 * Inclui fluxo de consentimento LGPD no primeiro contato.
 */
import { WAMessage, jidNormalizedUser } from '@whiskeysockets/baileys';
import { supabase } from '../db/supabase';
import { config } from '../config';
import { gerarMenuInicial } from '../routing/menu';
import { rotear } from '../routing';
import { getSocket } from './connection';

const AVISO_LGPD =
  `*Aviso de Privacidade* (Lei 13.709/2018 — LGPD)\n\n` +
  `Ao continuar esta conversa, você consente com o armazenamento ` +
  `das mensagens trocadas para fins exclusivos de atendimento pela ` +
  `{EMPRESA}.\n\n` +
  `Seus dados serão tratados com sigilo e utilizados apenas para ` +
  `prestar o serviço solicitado. Você pode a qualquer momento ` +
  `solicitar acesso, correção ou exclusão dos seus dados entrando ` +
  `em contato conosco.\n\n` +
  `Para mais informações, pergunte sobre nossa política de privacidade.`;

function extrairTexto(msg: WAMessage): string | null {
  const m = msg.message;
  if (!m) return null;
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    null
  );
}

function extrairTipo(msg: WAMessage): 'texto' | 'imagem' | 'documento' | 'audio' {
  const m = msg.message;
  if (!m) return 'texto';
  if (m.imageMessage) return 'imagem';
  if (m.documentMessage) return 'documento';
  if (m.audioMessage) return 'audio';
  return 'texto';
}

async function enviarERregistrar(
  jid: string,
  conversaId: string,
  texto: string,
  atendenteId?: string
): Promise<void> {
  const sock = getSocket();
  if (!sock) {
    console.error('[MSG] Socket não disponível para envio');
    return;
  }

  try {
    const sent = await sock.sendMessage(jid, { text: texto });
    await supabase.from('mensagens').insert({
      conversa_id: conversaId,
      direcao: 'saida',
      conteudo: texto,
      tipo: 'texto',
      wa_message_id: sent?.key?.id || null,
      status_envio: 'enviada',
      atendente_id: atendenteId || null,
    });
  } catch (err) {
    console.error('[MSG] Erro ao enviar mensagem:', err);
  }
}

/**
 * Busca ou cria o contato. Se for contato NOVO (primeiro contato),
 * retorna flag primeiroContato = true para disparar aviso LGPD.
 */
async function buscarOuCriarContato(jid: string, pushName?: string | null) {
  const numero = jidNormalizedUser(jid);

  const { data: existente } = await supabase
    .from('contatos')
    .select('*')
    .eq('numero_whatsapp', numero)
    .maybeSingle();

  if (existente) {
    const atualizacao: Record<string, any> = {
      ultimo_contato: new Date().toISOString(),
    };
    if (pushName && pushName !== existente.nome) {
      atualizacao.nome = pushName;
    }
    await supabase.from('contatos').update(atualizacao).eq('id', existente.id);
    return { contato: { ...existente, ...atualizacao }, primeiroContato: false };
  }

  const { data: novo, error } = await supabase
    .from('contatos')
    .insert({ numero_whatsapp: numero, nome: pushName || null })
    .select()
    .single();

  if (error) {
    console.error('Erro ao criar contato:', error.message);
    throw error;
  }

  return { contato: novo, primeiroContato: true };
}

async function buscarOuCriarConversa(contatoId: string): Promise<{ conversa: any; nova: boolean }> {
  const { data: existente } = await supabase
    .from('conversas')
    .select('*')
    .eq('contato_id', contatoId)
    .in('status', ['aberta', 'aguardando', 'atribuida'])
    .order('criada_em', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existente) return { conversa: existente, nova: false };

  // O protocolo é gerado automaticamente pelo trigger no banco
  const { data: nova, error } = await supabase
    .from('conversas')
    .insert({ contato_id: contatoId, status: 'aberta' })
    .select()
    .single();

  if (error) {
    console.error('Erro ao criar conversa:', error.message);
    throw error;
  }

  return { conversa: nova, nova: true };
}

async function salvarMensagemEntrada(
  conversaId: string,
  msg: WAMessage,
  conteudo: string | null,
  tipo: 'texto' | 'imagem' | 'documento' | 'audio'
) {
  const { error } = await supabase.from('mensagens').insert({
    conversa_id: conversaId,
    direcao: 'entrada',
    conteudo,
    tipo,
    wa_message_id: msg.key.id || null,
    status_envio: 'recebida',
  });
  if (error) console.error('Erro ao salvar mensagem:', error.message);
}

/**
 * Registra consentimento LGPD no banco.
 */
async function registrarConsentimento(contatoId: string, textoApresentado: string) {
  await supabase.from('lgpd_consentimentos').insert({
    contato_id: contatoId,
    tipo: 'atendimento',
    consentido: true,
    texto_apresentado: textoApresentado,
  });
}

/**
 * Handler principal.
 */
export async function processarMensagemRecebida(msg: WAMessage) {
  const jid = msg.key.remoteJid;
  if (!jid) return;

  if (jid.endsWith('@g.us') || jid === 'status@broadcast' || msg.key.fromMe) return;

  const conteudo = extrairTexto(msg);
  const tipo = extrairTipo(msg);

  if (!conteudo && tipo === 'texto') return;

  try {
    const { contato, primeiroContato } = await buscarOuCriarContato(jid, msg.pushName);
    const { conversa, nova } = await buscarOuCriarConversa(contato.id);

    await salvarMensagemEntrada(conversa.id, msg, conteudo, tipo);

    const protocolo = conversa.protocolo || '---';
    console.log(
      `[MSG] ${contato.nome || jid} → "${(conteudo || '').substring(0, 60)}" ` +
      `(protocolo: ${protocolo}, nova: ${nova})`
    );

    // --- FLUXO LGPD: aviso no primeiro contato ---
    if (primeiroContato) {
      const avisoLGPD = AVISO_LGPD.replace('{EMPRESA}', config.nomeEmpresa);
      await enviarERregistrar(jid, conversa.id, avisoLGPD);
      await registrarConsentimento(contato.id, avisoLGPD);
      console.log(`[LGPD] Aviso de privacidade enviado para ${contato.nome || jid}`);
    }

    // --- MENU DE BOAS-VINDAS ---
    if (nova) {
      const menu = gerarMenuInicial();
      // Inclui o protocolo na mensagem
      const menuComProtocolo = menu + `\n\n📋 *Protocolo:* ${protocolo}`;
      await enviarERregistrar(jid, conversa.id, menuComProtocolo);
      console.log(`[MENU] Menu enviado para ${contato.nome || jid} (protocolo: ${protocolo})`);
      return;
    }

    // Se a conversa já está atribuída a um atendente, não interfere
    if (conversa.status === 'atribuida' && conversa.atendente_id) {
      return;
    }

    // Se a conversa ainda não tem setor definido, faz o roteamento
    if (!conversa.setor_id) {
      const resultado = await rotear(conteudo);

      await supabase
        .from('conversas')
        .update({
          setor_id: resultado.setorId,
          status: 'aguardando',
          assunto: conteudo?.substring(0, 100) || null,
        })
        .eq('id', conversa.id);

      console.log(
        `[ROTA] ${contato.nome || jid} → ${resultado.setorNome} (via ${resultado.origem})`
      );

      if (resultado.respostaAutomatica) {
        const resposta = resultado.respostaAutomatica + `\n\n📋 *Protocolo:* ${protocolo}`;
        await enviarERregistrar(jid, conversa.id, resposta);
      }
      return;
    }
  } catch (err) {
    console.error('Erro ao processar mensagem:', err);
  }
}
