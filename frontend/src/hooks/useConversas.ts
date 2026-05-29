import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

interface Conversa {
  id: string;
  contato_id: string;
  setor_id: string | null;
  atendente_id: string | null;
  status: string;
  assunto: string | null;
  criada_em: string;
  atualizada_em: string;
  ultima_mensagem_em: string;
  contato_nome: string | null;
  contato_numero: string;
  setor_nome: string | null;
  nao_lidas: number;
}

export function useConversas(setorId: string | null, ehRecepcao: boolean) {
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    let query = supabase
      .from('conversas')
      .select('*, contatos(nome, numero_whatsapp), setores(nome)')
      .in('status', ['aberta', 'aguardando', 'atribuida'])
      .order('ultima_mensagem_em', { ascending: false });

    if (!ehRecepcao && setorId) {
      query = query.eq('setor_id', setorId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Erro ao carregar conversas:', error);
      setCarregando(false);
      return;
    }

    const mapeadas: Conversa[] = (data || []).map((c: any) => ({
      id: c.id,
      contato_id: c.contato_id,
      setor_id: c.setor_id,
      atendente_id: c.atendente_id,
      status: c.status,
      assunto: c.assunto,
      criada_em: c.criada_em,
      atualizada_em: c.atualizada_em,
      ultima_mensagem_em: c.ultima_mensagem_em,
      contato_nome: c.contatos?.nome || null,
      contato_numero: c.contatos?.numero_whatsapp || '',
      setor_nome: c.setores?.nome || null,
      nao_lidas: 0,
    }));

    setConversas(mapeadas);
    setCarregando(false);
  }, [setorId, ehRecepcao]);

  useEffect(() => {
    carregar();

    const channel = supabase
      .channel('conversas-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversas' },
        () => { carregar(); }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensagens' },
        () => { carregar(); }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [carregar]);

  return { conversas, carregando, recarregar: carregar };
}
