import { proto } from '@whiskeysockets/baileys';
import { AuthenticationCreds, AuthenticationState, SignalDataTypeMap } from '@whiskeysockets/baileys';
import { initAuthCreds, BufferJSON } from '@whiskeysockets/baileys';
import { supabase } from '../db/supabase';

const TABELA = 'whatsapp_sessao';

async function lerDado(id: string): Promise<any | null> {
  const { data, error } = await supabase
    .from(TABELA)
    .select('dados')
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return null;
  return JSON.parse(JSON.stringify(data.dados), BufferJSON.reviver);
}

async function salvarDado(id: string, valor: any): Promise<void> {
  const dados = JSON.parse(JSON.stringify(valor, BufferJSON.replacer));
  const { error } = await supabase
    .from(TABELA)
    .upsert(
      { id, dados, atualizado_em: new Date().toISOString() },
      { onConflict: 'id' }
    );

  if (error) {
    console.error(`Erro ao salvar auth state [${id}]:`, error.message);
  }
}

async function removerDado(id: string): Promise<void> {
  const { error } = await supabase
    .from(TABELA)
    .delete()
    .eq('id', id);

  if (error) {
    console.error(`Erro ao remover auth state [${id}]:`, error.message);
  }
}

/**
 * Auth state customizado que persiste credenciais e keys no Supabase
 * ao invés de usar useMultiFileAuthState (que grava em disco efêmero).
 */
export async function useSupabaseAuthState(): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
}> {
  const credsExistentes = await lerDado('creds');
  const creds: AuthenticationCreds = credsExistentes || initAuthCreds();

  const state: AuthenticationState = {
    creds,
    keys: {
      get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
        const resultado: { [id: string]: SignalDataTypeMap[T] } = {};

        for (const id of ids) {
          const valor = await lerDado(`${type}-${id}`);
          if (valor) {
            if (type === 'app-state-sync-key') {
              resultado[id] = proto.Message.AppStateSyncKeyData.fromObject(valor) as any;
            } else {
              resultado[id] = valor;
            }
          }
        }

        return resultado;
      },

      set: async (data: any) => {
        const operacoes: Promise<void>[] = [];

        for (const category of Object.keys(data)) {
          for (const id of Object.keys(data[category])) {
            const valor = data[category][id];
            const chave = `${category}-${id}`;

            if (valor) {
              operacoes.push(salvarDado(chave, valor));
            } else {
              operacoes.push(removerDado(chave));
            }
          }
        }

        await Promise.all(operacoes);
      },
    },
  };

  const saveCreds = async () => {
    await salvarDado('creds', state.creds);
  };

  return { state, saveCreds };
}
