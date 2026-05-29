import { supabase } from '../db/supabase';
import { getSocket } from './connection';

/**
 * Listener Realtime na tabela `mensagens`.
 * Quando o CRM insere uma mensagem com status_envio = 'pendente_envio',
 * este módulo detecta, envia pelo WhatsApp e atualiza o status.
 */
export function iniciarListenerEnvio(): void {
  console.log('[SENDER] Iniciando listener de mensagens pendentes...');

  const channel = supabase
    .channel('mensagens-pendentes')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'mensagens',
        filter: 'status_envio=eq.pendente_envio',
      },
      async (payload) => {
        const mensagem = payload.new as any;
        await processarEnvio(mensagem);
      }
    )
    .subscribe((status) => {
      console.log(`[SENDER] Realtime status: ${status}`);
    });
}

async function processarEnvio(mensagem: any): Promise<void> {
  const sock = getSocket();

  if (!sock) {
    console.error('[SENDER] Socket não disponível, marcando como falhou');
    await atualizarStatus(mensagem.id, 'falhou');
    return;
  }

  try {
    // Busca o JID do contato via conversa
    const { data: conversa } = await supabase
      .from('conversas')
      .select('contato_id')
      .eq('id', mensagem.conversa_id)
      .single();

    if (!conversa) {
      console.error(`[SENDER] Conversa ${mensagem.conversa_id} não encontrada`);
      await atualizarStatus(mensagem.id, 'falhou');
      return;
    }

    const { data: contato } = await supabase
      .from('contatos')
      .select('numero_whatsapp')
      .eq('id', conversa.contato_id)
      .single();

    if (!contato) {
      console.error(`[SENDER] Contato ${conversa.contato_id} não encontrado`);
      await atualizarStatus(mensagem.id, 'falhou');
      return;
    }

    const jid = contato.numero_whatsapp;

    // Envia conforme o tipo
    if (mensagem.tipo === 'documento' && mensagem.url_midia) {
      await sock.sendMessage(jid, {
        document: { url: mensagem.url_midia },
        mimetype: 'application/pdf',
        fileName: mensagem.conteudo || 'documento.pdf',
      });
    } else if (mensagem.tipo === 'imagem' && mensagem.url_midia) {
      await sock.sendMessage(jid, {
        image: { url: mensagem.url_midia },
        caption: mensagem.conteudo || undefined,
      });
    } else if (mensagem.tipo === 'audio' && mensagem.url_midia) {
      await sock.sendMessage(jid, {
        audio: { url: mensagem.url_midia },
        mimetype: 'audio/mpeg',
      });
    } else {
      await sock.sendMessage(jid, {
        text: mensagem.conteudo || '',
      });
    }

    await atualizarStatus(mensagem.id, 'enviada');
    console.log(
      `[SENDER] Mensagem ${mensagem.id.substring(0, 8)}... enviada para ${jid}`
    );
  } catch (err) {
    console.error(`[SENDER] Falha ao enviar mensagem ${mensagem.id}:`, err);
    await atualizarStatus(mensagem.id, 'falhou');
  }
}

async function atualizarStatus(
  mensagemId: string,
  status: 'enviada' | 'falhou'
): Promise<void> {
  const { error } = await supabase
    .from('mensagens')
    .update({ status_envio: status })
    .eq('id', mensagemId);

  if (error) {
    console.error(`[SENDER] Erro ao atualizar status: ${error.message}`);
  }
}
