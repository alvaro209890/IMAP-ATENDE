/**
 * Orquestrador de roteamento — executa a classificação em cascata.
 *
 * Ordem de prioridade:
 * 1. Menu numérico (1-4) → resolução imediata
 * 2. Palavras-chave (tabela regras_roteamento) → match por substring
 * 3. IA Groq (llama-3.1-8b-instant) → classificação semântica
 * 4. Fallback → Recepção (Andréia faz a triagem manual)
 *
 * A Groq só é chamada se as etapas 1 e 2 falharem, economizando requisições.
 */
import { supabase } from '../db/supabase';
import { classificarPorMenu } from './menu';
import { classificarPorPalavrasChave } from './keywords';
import { classificarPorIA } from './groq';

interface ResultadoRoteamento {
  setorId: string;
  setorNome: string;
  origem: 'menu' | 'palavra-chave' | 'ia' | 'fallback';
  respostaAutomatica: string | null;
}

const RESPOSTA_PADRAO_POR_SETOR: Record<string, string> = {
  'Ambiental': 'Encaminhei para o setor ambiental. Em instantes você será atendido(a). 🌿',
  'Florestal': 'Encaminhei para o setor de engenharia florestal. Em instantes você será atendido(a). 🌲',
  'Administrativo': 'Encaminhei para o setor administrativo. Em instantes você será atendido(a). 📋',
  'Recepção': 'Encaminhei para a recepção. Em instantes você será atendido(a). 😊',
};

async function obterSetorRecepcao(): Promise<{ id: string; nome: string }> {
  const { data } = await supabase
    .from('setores')
    .select('id, nome')
    .eq('nome', 'Recepção')
    .single();

  return data!;
}

/**
 * Executa o roteamento em cascata:
 * 1. Menu numérico
 * 2. Palavras-chave
 * 3. Classificação IA (Groq)
 * 4. Fallback → Recepção
 */
export async function rotear(texto: string | null): Promise<ResultadoRoteamento> {
  if (!texto || texto.trim().length === 0) {
    const recepcao = await obterSetorRecepcao();
    return {
      setorId: recepcao.id,
      setorNome: recepcao.nome,
      origem: 'fallback',
      respostaAutomatica: RESPOSTA_PADRAO_POR_SETOR['Recepção'],
    };
  }

  // 1. Menu numérico
  const porMenu = await classificarPorMenu(texto);
  if (porMenu) {
    return {
      setorId: porMenu.setorId,
      setorNome: porMenu.setorNome,
      origem: 'menu',
      respostaAutomatica: RESPOSTA_PADRAO_POR_SETOR[porMenu.setorNome] || null,
    };
  }

  // 2. Palavras-chave
  const porPalavra = await classificarPorPalavrasChave(texto);
  if (porPalavra) {
    // Busca o nome do setor para a resposta padrão
    const { data: setor } = await supabase
      .from('setores')
      .select('nome')
      .eq('id', porPalavra.setorId)
      .single();

    const nomeSetor = setor?.nome || '';

    return {
      setorId: porPalavra.setorId,
      setorNome: nomeSetor,
      origem: 'palavra-chave',
      respostaAutomatica: porPalavra.respostaAutomatica || RESPOSTA_PADRAO_POR_SETOR[nomeSetor] || null,
    };
  }

  // 3. Classificação por IA (Groq)
  const porIA = await classificarPorIA(texto);
  if (porIA) {
    return {
      setorId: porIA.setorId,
      setorNome: porIA.setorNome,
      origem: 'ia',
      respostaAutomatica: RESPOSTA_PADRAO_POR_SETOR[porIA.setorNome] || null,
    };
  }

  // 4. Fallback → Recepção
  const recepcao = await obterSetorRecepcao();
  return {
    setorId: recepcao.id,
    setorNome: recepcao.nome,
    origem: 'fallback',
    respostaAutomatica: RESPOSTA_PADRAO_POR_SETOR['Recepção'],
  };
}
