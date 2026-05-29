import { WAMessage, jidNormalizedUser } from '@whiskeysockets/baileys';
import { supabase } from '../db/supabase';
import { gerarMenuInicial } from '../routing/menu';
import { rotear } from '../routing';
import { getSocket } from './connection';

/**
 * Extrai o texto de uma mensagem do WhatsApp.
 */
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

/**
 * Determina o tipo de mídia da mensagem.
 */
function extrairTipo(msg: WAMessage): 'texto' | 'imagem' | 'documento' | 'audio' {
  const m = msg.message;
  if (!m) return 'texto';

  if (m.imageMessage) return 'imagem';
  if (m.documentMessage) return 'documento';
  if (m.audioMessage) return 'audio';
  return 'texto';
}

/**
 * Envia uma mensagem de texto pelo WhatsApp e registra no banco.
 */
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
 * Busca ou cria o contato no banco a partir do JID.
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

    await supabase
      .from('contatos')
      .update(atualizacao)
      .eq('id', existente.id);

    return { ...existente, ...atualizacao };
  }

  const { data: novo, error } = await supabase
    .from('contatos')
    .insert({
      numero_whatsapp: numero,
      nome: pushName || null,
    })
    .select()
    .single();

  if (error) {
    console.error('Erro ao criar contato:', error.message);
    throw error;
  }

  return novo;
}

/**
 * Busca conversa aberta/aguardando/atribuida para o contato, ou cria uma nova.
 * Retorna a conversa e um flag indicando se é nova (precisa de menu).
 */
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

  const { data: nova, error } = await supabase
    .from('conversas')
    .insert({
      contato_id: contatoId,
      status: 'aberta',
    })
    .select()
    .single();

  if (error) {
    console.error('Erro ao criar conversa:', error.message);
    throw error;
  }

  return { conversa: nova, nova: true };
}

/**
 * Salva uma mensagem recebida no banco.
 */
async function salvarMensagemEntrada(
  conversaId: string,
  msg: WAMessage,
  conteudo: string | null,
  tipo: 'texto' | 'imagem' | 'documento' | 'audio'
) {
  const { error } = await supabase
    .from('mensagens')
    .insert({
      conversa_id: conversaId,
      direcao: 'entrada',
      conteudo,
      tipo,
      wa_message_id: msg.key.id || null,
      status_envio: 'recebida',
    });

  if (error) {
    console.error('Erro ao salvar mensagem:', error.message);
  }
}

/**
 * Handler principal — processa cada mensagem recebida do WhatsApp.
 */
export async function processarMensagemRecebida(msg: WAMessage) {
  const jid = msg.key.remoteJid;
  if (!jid) return;

  // Ignora grupos, status/broadcast e mensagens próprias
  if (jid.endsWith('@g.us') || jid === 'status@broadcast' || msg.key.fromMe) {
    return;
  }

  const conteudo = extrairTexto(msg);
  const tipo = extrairTipo(msg);

  // Ignora mensagens completamente vazias (notificações do sistema)
  if (!conteudo && tipo === 'texto') return;

  try {
    const contato = await buscarOuCriarContato(jid, msg.pushName);
    const { conversa, nova } = await buscarOuCriarConversa(contato.id);

    // Salva a mensagem de entrada
    await salvarMensagemEntrada(conversa.id, msg, conteudo, tipo);

    console.log(
      `[MSG] ${contato.nome || jid} → "${(conteudo || '').substring(0, 60)}" ` +
      `(conversa: ${conversa.id.substring(0, 8)}..., nova: ${nova})`
    );

    // --- FLUXO DE AUTO-ATENDIMENTO ---

    // Se é conversa nova, envia o menu de boas-vindas
    if (nova) {
      const menu = gerarMenuInicial();
      await enviarERregistrar(jid, conversa.id, menu);
      console.log(`[MENU] Menu enviado para ${contato.nome || jid}`);
      return;
    }

    // Se a conversa já está atribuída a um atendente, não interfere
    if (conversa.status === 'atribuida' && conversa.atendente_id) {
      console.log(`[ROTA] Conversa já atribuída, mensagem salva sem roteamento`);
      return;
    }

    // Se a conversa ainda não tem setor definido, faz o roteamento
    if (!conversa.setor_id) {
      const resultado = await rotear(conteudo);

      // Atualiza a conversa com o setor definido
      await supabase
        .from('conversas')
        .update({
          setor_id: resultado.setorId,
          status: 'aguardando',
          assunto: conteudo?.substring(0, 100) || null,
        })
        .eq('id', conversa.id);

      console.log(
        `[ROTA] ${contato.nome || jid} → ${resultado.setorNome} ` +
        `(via ${resultado.origem})`
      );

      // Envia resposta automática ao cliente
      if (resultado.respostaAutomatica) {
        await enviarERregistrar(jid, conversa.id, resultado.respostaAutomatica);
      }

      return;
    }

    // Conversa já tem setor mas não tem atendente — mensagem fica no banco
    // e aparece no CRM para o setor correto pegar
    console.log(
      `[MSG] Mensagem salva na conversa do setor ` +
      `(aguardando atendente)`
    );
  } catch (err) {
    console.error('Erro ao processar mensagem:', err);
  }
}
