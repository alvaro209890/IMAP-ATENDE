/**
 * Histórico de conversas encerradas.
 * Permite consultar conversas antigas com busca por nome do contato.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, Search, User, Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ConversaEncerrada {
  id: string;
  assunto: string | null;
  criada_em: string;
  atualizada_em: string;
  contato_nome: string | null;
  contato_numero: string;
  setor_nome: string | null;
}

interface HistoricoProps {
  setorId: string | null;
  ehRecepcao: boolean;
}

export default function Historico({ setorId, ehRecepcao }: HistoricoProps) {
  const [conversas, setConversas] = useState<ConversaEncerrada[]>([]);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    carregar();
  }, [setorId, ehRecepcao]);

  async function carregar() {
    let query = supabase
      .from('conversas')
      .select('id, assunto, criada_em, atualizada_em, contatos(nome, numero_whatsapp), setores(nome)')
      .eq('status', 'encerrada')
      .order('atualizada_em', { ascending: false })
      .limit(100);

    if (!ehRecepcao && setorId) {
      query = query.eq('setor_id', setorId);
    }

    const { data } = await query;

    setConversas(
      (data || []).map((c: any) => ({
        id: c.id,
        assunto: c.assunto,
        criada_em: c.criada_em,
        atualizada_em: c.atualizada_em,
        contato_nome: c.contatos?.nome || null,
        contato_numero: c.contatos?.numero_whatsapp || '',
        setor_nome: c.setores?.nome || null,
      }))
    );
    setCarregando(false);
  }

  const filtradas = busca.trim()
    ? conversas.filter((c) => {
        const termo = busca.toLowerCase();
        return (
          (c.contato_nome || '').toLowerCase().includes(termo) ||
          c.contato_numero.includes(termo) ||
          (c.assunto || '').toLowerCase().includes(termo)
        );
      })
    : conversas;

  function formatarData(iso: string): string {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return (
    <div style={estilos.container}>
      <h2 style={estilos.titulo}>
        <Archive size={20} />
        Conversas encerradas
      </h2>

      <div style={estilos.buscaContainer}>
        <Search size={16} color="#999" />
        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, número ou assunto..."
          style={estilos.inputBusca}
        />
      </div>

      {carregando ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#999' }}>Carregando...</div>
      ) : filtradas.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#999' }}>
          {busca ? 'Nenhum resultado encontrado' : 'Nenhuma conversa encerrada'}
        </div>
      ) : (
        <div style={estilos.lista}>
          {filtradas.map((c) => (
            <div
              key={c.id}
              style={estilos.item}
              onClick={() => navigate(`/chat/${c.id}`)}
            >
              <div style={estilos.avatar}>
                <User size={20} color="#fff" />
              </div>
              <div style={estilos.info}>
                <div style={estilos.topo}>
                  <span style={estilos.nome}>
                    {c.contato_nome || c.contato_numero.replace('@s.whatsapp.net', '')}
                  </span>
                  {c.setor_nome && (
                    <span style={estilos.badge}>{c.setor_nome}</span>
                  )}
                </div>
                <div style={estilos.assunto}>{c.assunto || 'Sem assunto'}</div>
                <div style={estilos.datas}>
                  <Clock size={11} />
                  <span>{formatarData(c.criada_em)} — {formatarData(c.atualizada_em)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  container: {
    padding: '1.25rem',
  },
  titulo: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    margin: '0 0 1rem',
    fontSize: '1.15rem',
    color: '#1a1a1a',
  },
  buscaContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '0.5rem 0.75rem',
    background: '#f0f2f5',
    borderRadius: '20px',
    marginBottom: '1rem',
  },
  inputBusca: {
    flex: 1,
    border: 'none',
    background: 'none',
    outline: 'none',
    fontSize: '0.9rem',
  },
  lista: {
    display: 'flex',
    flexDirection: 'column',
  },
  item: {
    display: 'flex',
    gap: '0.75rem',
    padding: '0.75rem 0.5rem',
    borderBottom: '1px solid #f0f0f0',
    cursor: 'pointer',
    borderRadius: '6px',
    transition: 'background 0.15s',
  },
  avatar: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    background: '#6b7280',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  topo: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  nome: {
    fontWeight: 600,
    fontSize: '0.9rem',
  },
  badge: {
    fontSize: '0.65rem',
    background: '#6366f1',
    color: '#fff',
    padding: '1px 7px',
    borderRadius: '8px',
  },
  assunto: {
    fontSize: '0.8rem',
    color: '#666',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    marginTop: '2px',
  },
  datas: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '0.7rem',
    color: '#999',
    marginTop: '3px',
  },
};
