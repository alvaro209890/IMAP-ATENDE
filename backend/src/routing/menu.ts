import { config } from '../config';
import { supabase } from '../db/supabase';

// Mapeamento do menu numérico para nome do setor
const OPCOES_MENU: Record<string, string> = {
  '1': 'Ambiental',
  '2': 'Florestal',
  '3': 'Administrativo',
  '4': 'Recepção',
};

export function gerarMenuInicial(): string {
  return (
    `Olá! Você está falando com a *${config.nomeEmpresa}*. Como posso te direcionar?\n\n` +
    `1️⃣ - CAR / regularização ambiental\n` +
    `2️⃣ - Licenciamento e projetos florestais\n` +
    `3️⃣ - Financeiro / recibos / contratos\n` +
    `4️⃣ - Falar com a recepção`
  );
}

/**
 * Verifica se o texto é uma opção do menu (1, 2, 3 ou 4).
 * Retorna o setor_id correspondente ou null.
 */
export async function classificarPorMenu(texto: string): Promise<{ setorId: string; setorNome: string } | null> {
  const opcao = texto.trim();
  const nomeSetor = OPCOES_MENU[opcao];
  if (!nomeSetor) return null;

  const { data } = await supabase
    .from('setores')
    .select('id, nome')
    .eq('nome', nomeSetor)
    .single();

  if (!data) return null;

  return { setorId: data.id, setorNome: data.nome };
}
