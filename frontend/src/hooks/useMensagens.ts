import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

interface Mensagem {
  id: string;
  conversa_id: string;
  direcao: 'entrada' | 'saida';
  conteudo: string | null;
  tipo: string;
  url_midia: string | null;
  status_envio: string;
  atendente_id: string | null;
  criada_em: string;
}

export function useMensagens(conversaId: string | null) {
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    if (!conversaId) {
      setMensagens([]);
      setCarregando(false);
      return;
    }

    const { data, error } = await supabase
      .from('mensagens')
      .select('*')
      .eq('conversa_id', conversaId)
      .order('criada_em', { ascending: true });

    if (error) {
      console.error('Erro ao carregar mensagens:', error);
    } else {
      setMensagens(data || []);
    }
    setCarregando(false);
  }, [conversaId]);

  useEffect(() => {
    carregar();

    if (!conversaId) return;

    const channel = supabase
      .channel(`mensagens-${conversaId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mensagens',
          filter: `conversa_id=eq.${conversaId}`,
        },
        (payload) => {
          setMensagens((prev) => [...prev, payload.new as Mensagem]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'mensagens',
          filter: `conversa_id=eq.${conversaId}`,
        },
        (payload) => {
          setMensagens((prev) =>
            prev.map((m) => (m.id === (payload.new as Mensagem).id ? (payload.new as Mensagem) : m))
          );
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [conversaId, carregar]);

  async function enviarMensagem(conversaId: string, conteudo: string, atendenteId: string) {
    const { error } = await supabase.from('mensagens').insert({
      conversa_id: conversaId,
      direcao: 'saida',
      conteudo,
      tipo: 'texto',
      status_envio: 'pendente_envio',
      atendente_id: atendenteId,
    });

    if (error) {
      console.error('Erro ao enviar mensagem:', error);
      throw error;
    }
  }

  async function enviarArquivo(
    conversaId: string,
    arquivo: File,
    atendenteId: string
  ) {
    const caminho = `documentos/${conversaId}/${Date.now()}_${arquivo.name}`;

    const { error: uploadError } = await supabase.storage
      .from('atendimento')
      .upload(caminho, arquivo);

    if (uploadError) {
      console.error('Erro no upload:', uploadError);
      throw uploadError;
    }

    const { data: urlData } = supabase.storage
      .from('atendimento')
      .getPublicUrl(caminho);

    const tipo = arquivo.type.startsWith('image/') ? 'imagem' : 'documento';

    const { error } = await supabase.from('mensagens').insert({
      conversa_id: conversaId,
      direcao: 'saida',
      conteudo: arquivo.name,
      tipo,
      url_midia: urlData.publicUrl,
      status_envio: 'pendente_envio',
      atendente_id: atendenteId,
    });

    if (error) throw error;
  }

  return { mensagens, carregando, enviarMensagem, enviarArquivo };
}
