/**
 * Lista de conversas ativas — filtrada por setor do atendente,
 * com busca por nome/número e indicador de novas mensagens.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Clock, User, Search } from 'lucide-react';
import { useConversas } from '../hooks/useConversas';

interface ConversasProps {
  setorId: string | null;
  ehRecepcao: boolean;
}

function tempoAtras(data: string): string {
  const diff = Date.now() - new Date(data).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

const CORES_STATUS: Record<string, string> = {
  aberta: '#f59e0b',
  aguardando: '#3b82f6',
  atribuida: '#10b981',
  encerrada: '#6b7280',
};

export default function Conversas({ setorId, ehRecepcao }: ConversasProps) {
  const { conversas, carregando } = useConversas(setorId, ehRecepcao);
  const [busca, setBusca] = useState('');
  const navigate = useNavigate();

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

  return (
    <div style={estilos.wrapper}>
      {/* Barra de busca */}
      <div style={estilos.headerBusca}>
        <h2 style={estilos.titulo}>Conversas</h2>
        <div style={estilos.buscaContainer}>
          <Search size={16} color="#999" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou número..."
            style={estilos.inputBusca}
          />
        </div>
      </div>

      {carregando ? (
        <div style={estilos.loading}>Carregando conversas...</div>
      ) : filtradas.length === 0 ? (
        <div style={estilos.vazio}>
          <MessageSquare size={48} color="#ccc" />
          <p>{busca ? 'Nenhum resultado encontrado' : 'Nenhuma conversa no momento'}</p>
        </div>
      ) : (
        <div style={estilos.lista}>
          {filtradas.map((c) => (
            <div
              key={c.id}
              style={estilos.item}
              onClick={() => navigate(`/chat/${c.id}`)}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#f8f9fa')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <div style={estilos.avatar}>
                <User size={24} color="#fff" />
              </div>
              <div style={estilos.info}>
                <div style={estilos.topo}>
                  <span style={estilos.nome}>
                    {c.contato_nome || c.contato_numero.replace('@s.whatsapp.net', '')}
                  </span>
                  <span style={estilos.tempo}>
                    <Clock size={12} />
                    {tempoAtras(c.ultima_mensagem_em)}
                  </span>
                </div>
                <div style={estilos.assunto}>
                  {c.assunto || 'Nova conversa'}
                </div>
                <div style={estilos.tags}>
                  <span
                    style={{
                      ...estilos.badge,
                      background: CORES_STATUS[c.status] || '#999',
                    }}
                  >
                    {c.status}
                  </span>
                  {c.setor_nome && (
                    <span style={{ ...estilos.badge, background: '#6366f1' }}>
                      {c.setor_nome}
                    </span>
                  )}
                  {c.nao_lidas > 0 && (
                    <span style={estilos.badgeNaoLidas}>
                      {c.nao_lidas}
                    </span>
                  )}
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
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  headerBusca: {
    padding: '1rem 1rem 0.75rem',
    borderBottom: '1px solid #eee',
  },
  titulo: {
    margin: '0 0 0.65rem',
    fontSize: '1.15rem',
    color: '#1a1a1a',
  },
  buscaContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '0.45rem 0.75rem',
    background: '#f0f2f5',
    borderRadius: '20px',
  },
  inputBusca: {
    flex: 1,
    border: 'none',
    background: 'none',
    outline: 'none',
    fontSize: '0.85rem',
  },
  loading: {
    padding: '2rem',
    textAlign: 'center',
    color: '#666',
  },
  vazio: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '4rem 2rem',
    color: '#999',
    gap: '1rem',
  },
  lista: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'auto',
    flex: 1,
  },
  item: {
    display: 'flex',
    gap: '0.75rem',
    padding: '0.85rem 1rem',
    borderBottom: '1px solid #f0f0f0',
    cursor: 'pointer',
    transition: 'background 0.15s',
  },
  avatar: {
    width: '42px',
    height: '42px',
    borderRadius: '50%',
    background: '#1a7f37',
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nome: {
    fontWeight: 600,
    fontSize: '0.95rem',
    color: '#1a1a1a',
  },
  tempo: {
    fontSize: '0.75rem',
    color: '#999',
    display: 'flex',
    alignItems: 'center',
    gap: '3px',
  },
  assunto: {
    fontSize: '0.85rem',
    color: '#666',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    marginTop: '2px',
  },
  tags: {
    display: 'flex',
    gap: '0.35rem',
    marginTop: '4px',
    alignItems: 'center',
  },
  badge: {
    fontSize: '0.7rem',
    color: '#fff',
    padding: '1px 8px',
    borderRadius: '10px',
    fontWeight: 500,
  },
  badgeNaoLidas: {
    fontSize: '0.7rem',
    color: '#fff',
    background: '#e11d48',
    padding: '1px 7px',
    borderRadius: '10px',
    fontWeight: 700,
    marginLeft: 'auto',
  },
};
