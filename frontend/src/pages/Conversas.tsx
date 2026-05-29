import { useNavigate } from 'react-router-dom';
import { MessageSquare, Clock, User } from 'lucide-react';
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
  const navigate = useNavigate();

  if (carregando) {
    return <div style={estilos.loading}>Carregando conversas...</div>;
  }

  if (conversas.length === 0) {
    return (
      <div style={estilos.vazio}>
        <MessageSquare size={48} color="#ccc" />
        <p>Nenhuma conversa no momento</p>
      </div>
    );
  }

  return (
    <div style={estilos.lista}>
      {conversas.map((c) => (
        <div
          key={c.id}
          style={estilos.item}
          onClick={() => navigate(`/chat/${c.id}`)}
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
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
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
  },
  item: {
    display: 'flex',
    gap: '0.75rem',
    padding: '0.85rem 1rem',
    borderBottom: '1px solid #eee',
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
  },
  badge: {
    fontSize: '0.7rem',
    color: '#fff',
    padding: '1px 8px',
    borderRadius: '10px',
    fontWeight: 500,
  },
};
