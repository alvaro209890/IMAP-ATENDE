import { config } from '../config';
import { supabase } from '../db/supabase';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODELO = 'llama-3.1-8b-instant';
const LIMIAR_CONFIANCA = 0.6;

// Mapeamento do label retornado pela IA para o nome do setor no banco
const MAPA_SETORES: Record<string, string> = {
  florestal: 'Florestal',
  ambiental: 'Ambiental',
  administrativo: 'Administrativo',
  recepcao: 'Recepção',
};

interface ClassificacaoGroq {
  setorId: string;
  setorNome: string;
  confianca: number;
}

/**
 * Classifica a intenção do cliente usando a API da Groq.
 * Retorna null se a confiança for baixa, se falhar, ou se não houver API key.
 */
export async function classificarPorIA(mensagem: string): Promise<ClassificacaoGroq | null> {
  if (!config.groqApiKey) {
    console.warn('[GROQ] API key não configurada, pulando classificação por IA');
    return null;
  }

  try {
    const resp = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODELO,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Você classifica mensagens de clientes de uma empresa de engenharia florestal e ambiental. ' +
              'Responda APENAS com um JSON: {"setor": "florestal|ambiental|administrativo|recepcao", "confianca": 0.0-1.0}. ' +
              'Sem texto fora do JSON. ' +
              'Use "ambiental" para CAR, licenciamento, outorga; ' +
              '"florestal" para manejo, projetos florestais, georreferenciamento; ' +
              '"administrativo" para recibos, boletos, contratos, pagamentos, agendamento; ' +
              '"recepcao" quando estiver em dúvida ou for assunto geral.',
          },
          { role: 'user', content: mensagem },
        ],
      }),
    });

    if (resp.status === 429) {
      console.warn('[GROQ] Rate limit atingido (429), direcionando para Recepção');
      return null;
    }

    if (!resp.ok) {
      console.error(`[GROQ] Erro HTTP ${resp.status}: ${await resp.text()}`);
      return null;
    }

    const data: any = await resp.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content);
    const setor = parsed.setor as string;
    const confianca = Number(parsed.confianca);

    if (!setor || isNaN(confianca) || confianca < LIMIAR_CONFIANCA) {
      console.log(`[GROQ] Confiança baixa (${confianca}) ou setor inválido (${setor})`);
      return null;
    }

    const nomeSetor = MAPA_SETORES[setor];
    if (!nomeSetor) return null;

    const { data: setorDb } = await supabase
      .from('setores')
      .select('id, nome')
      .eq('nome', nomeSetor)
      .single();

    if (!setorDb) return null;

    console.log(`[GROQ] Classificou como "${setorDb.nome}" (confiança: ${confianca})`);

    return {
      setorId: setorDb.id,
      setorNome: setorDb.nome,
      confianca,
    };
  } catch (err) {
    console.error('[GROQ] Erro na classificação:', err);
    return null;
  }
}
