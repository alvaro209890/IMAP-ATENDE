import { supabase } from '../db/supabase';

interface RegraMatch {
  setorId: string;
  prioridade: number;
  respostaAutomatica: string | null;
}

/**
 * Busca palavras-chave na tabela regras_roteamento.
 * Compara cada palavra-chave ativa contra o texto (case-insensitive).
 * Retorna a regra de maior prioridade, ou null.
 */
export async function classificarPorPalavrasChave(texto: string): Promise<RegraMatch | null> {
  const { data: regras, error } = await supabase
    .from('regras_roteamento')
    .select('palavra_chave, setor_id, prioridade, resposta_automatica')
    .eq('ativo', true)
    .order('prioridade', { ascending: false });

  if (error || !regras || regras.length === 0) return null;

  const textoNorm = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  let melhorMatch: RegraMatch | null = null;

  for (const regra of regras) {
    const palavraNorm = regra.palavra_chave
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');

    if (textoNorm.includes(palavraNorm)) {
      if (!melhorMatch || regra.prioridade > melhorMatch.prioridade) {
        melhorMatch = {
          setorId: regra.setor_id,
          prioridade: regra.prioridade,
          respostaAutomatica: regra.resposta_automatica,
        };
      }
    }
  }

  return melhorMatch;
}
