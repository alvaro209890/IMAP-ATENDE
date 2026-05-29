/**
 * Tela de conversa (chat) — exibe histórico de mensagens, permite
 * responder, enviar arquivos, usar respostas rápidas, redirecionar
 * e encerrar conversa. Inclui player de áudio, lightbox de imagens
 * e notificação sonora ao receber mensagens.
 */
import { useState, useEffect, useRef, type FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Send, Paperclip, RefreshCw, X, FileText } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useMensagens } from '../hooks/useMensagens';
import { useNotificacao } from '../hooks/useNotificacao';
import RespostasRapidas from '../components/RespostasRapidas';
import AudioPlayer from '../components/AudioPlayer';
import ImagemLightbox from '../components/ImagemLightbox';

interface ChatProps {
  atendenteId: string;
  ehRecepcao: boolean;
}

export default function Chat({ atendenteId, ehRecepcao }: ChatProps) {
  const { conversaId } = useParams<{ conversaId: string }>();
  const navigate = useNavigate();
  const { mensagens, carregando, enviarMensagem, enviarArquivo } = useMensagens(conversaId || null);
  const { tocarSom } = useNotificacao();
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [contato, setContato] = useState<any>(null);
  const [conversa, setConversa] = useState<any>(null);
  const [setores, setSetores] = useState<any[]>([]);
  const [mostrarRedirecionamento, setMostrarRedirecionamento] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const msgCountRef = useRef(0);

  useEffect(() => {
    if (!conversaId) return;
    carregarDadosConversa();
    carregarSetores();
    atribuirConversa();
  }, [conversaId]);

  // Auto-scroll + notificação sonora ao receber nova mensagem
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
    // Toca som quando chega mensagem nova de entrada
    if (mensagens.length > msgCountRef.current && msgCountRef.current > 0) {
      const ultima = mensagens[mensagens.length - 1];
      if (ultima.direcao === 'entrada') {
        tocarSom();
      }
    }
    msgCountRef.current = mensagens.length;
  }, [mensagens, tocarSom]);

  async function carregarDadosConversa() {
    const { data } = await supabase
      .from('conversas')
      .select('*, contatos(nome, numero_whatsapp), setores(nome)')
      .eq('id', conversaId!)
      .single();

    if (data) {
      setConversa(data);
      setContato(data.contatos);
    }
  }

  async function carregarSetores() {
    const { data } = await supabase.from('setores').select('id, nome');
    setSetores(data || []);
  }

  async function atribuirConversa() {
    if (!conversaId) return;
    await supabase
      .from('conversas')
      .update({ atendente_id: atendenteId, status: 'atribuida' })
      .eq('id', conversaId)
      .in('status', ['aberta', 'aguardando']);
  }

  async function handleEnviar(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim() || !conversaId) return;
    setEnviando(true);
    try {
      await enviarMensagem(conversaId, texto.trim(), atendenteId);
      setTexto('');
    } catch {
      alert('Erro ao enviar mensagem');
    }
    setEnviando(false);
  }

  async function handleArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !conversaId) return;
    setEnviando(true);
    try {
      await enviarArquivo(conversaId, file, atendenteId);
    } catch {
      alert('Erro ao enviar arquivo');
    }
    setEnviando(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function redirecionar(novoSetorId: string) {
    if (!conversaId) return;
    await supabase
      .from('conversas')
      .update({ setor_id: novoSetorId, atendente_id: null, status: 'aguardando' })
      .eq('id', conversaId);
    setMostrarRedirecionamento(false);
    navigate('/');
  }

  async function encerrarConversa() {
    if (!conversaId) return;
    await supabase.from('conversas').update({ status: 'encerrada' }).eq('id', conversaId);
    navigate('/');
  }

  const nomeContato = contato?.nome || contato?.numero_whatsapp?.replace('@s.whatsapp.net', '') || '...';
  const ehEncerrada = conversa?.status === 'encerrada';

  return (
    <div style={estilos.container}>
      {/* Header */}
      <div style={estilos.header}>
        <button onClick={() => navigate('/')} style={estilos.btnVoltar}>
          <ArrowLeft size={20} />
        </button>
        <div style={estilos.headerInfo}>
          <span style={estilos.headerNome}>{nomeContato}</span>
          <span style={estilos.headerSetor}>
            {(conversa as any)?.setores?.nome || ''}
            {ehEncerrada && ' — Encerrada'}
          </span>
        </div>
        {!ehEncerrada && (
          <div style={estilos.headerAcoes}>
            {ehRecepcao && (
              <button
                onClick={() => setMostrarRedirecionamento(!mostrarRedirecionamento)}
                style={estilos.btnAcao}
                title="Redirecionar"
              >
                <RefreshCw size={18} />
              </button>
            )}
            <button onClick={encerrarConversa} style={{ ...estilos.btnAcao, color: '#fca5a5' }} title="Encerrar">
              <X size={18} />
            </button>
          </div>
        )}
      </div>

      {/* Painel de redirecionamento */}
      {mostrarRedirecionamento && (
        <div style={estilos.redirecionar}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Redirecionar para:</span>
          {setores.map((s) => (
            <button key={s.id} onClick={() => redirecionar(s.id)} style={estilos.btnSetor}>
              {s.nome}
            </button>
          ))}
        </div>
      )}

      {/* Mensagens */}
      <div ref={scrollRef} style={estilos.mensagens}>
        {carregando ? (
          <p style={{ textAlign: 'center', color: '#999' }}>Carregando...</p>
        ) : mensagens.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#999', marginTop: '2rem' }}>Nenhuma mensagem ainda</p>
        ) : (
          mensagens.map((m) => {
            const eSaida = m.direcao === 'saida';
            return (
              <div
                key={m.id}
                style={{
                  ...estilos.balao,
                  alignSelf: eSaida ? 'flex-end' : 'flex-start',
                  background: eSaida ? '#dcf8c6' : '#fff',
                  borderTopRightRadius: eSaida ? '4px' : '8px',
                  borderTopLeftRadius: eSaida ? '8px' : '4px',
                }}
              >
                {/* Imagem com lightbox */}
                {m.url_midia && m.tipo === 'imagem' && (
                  <ImagemLightbox src={m.url_midia} alt={m.conteudo || ''} />
                )}

                {/* Áudio com player */}
                {m.url_midia && m.tipo === 'audio' && (
                  <AudioPlayer src={m.url_midia} />
                )}

                {/* Documento com link */}
                {m.url_midia && m.tipo === 'documento' && (
                  <a
                    href={m.url_midia}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={estilos.docLink}
                  >
                    <FileText size={18} />
                    <span>{m.conteudo || 'Documento'}</span>
                  </a>
                )}

                {/* Texto */}
                {m.tipo === 'texto' && m.conteudo && (
                  <span style={{ whiteSpace: 'pre-wrap' }}>{m.conteudo}</span>
                )}

                {/* Caption de imagem */}
                {m.tipo === 'imagem' && m.conteudo && (
                  <span style={{ fontSize: '0.85rem', marginTop: '4px', display: 'block' }}>{m.conteudo}</span>
                )}

                {/* Meta: hora + status */}
                <div style={estilos.metaMensagem}>
                  <span>{new Date(m.criada_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                  {eSaida && (
                    <span style={{ marginLeft: '4px' }}>
                      {m.status_envio === 'enviada' ? '✓✓' : m.status_envio === 'pendente_envio' ? '⏳' : m.status_envio === 'falhou' ? '✗' : ''}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Input (escondido se conversa encerrada) */}
      {!ehEncerrada && (
        <form onSubmit={handleEnviar} style={estilos.inputBar}>
          <RespostasRapidas onSelecionar={(t) => setTexto(t)} />
          <input type="file" ref={fileRef} onChange={handleArquivo} style={{ display: 'none' }} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            style={estilos.btnClip}
            disabled={enviando}
          >
            <Paperclip size={20} />
          </button>
          <input
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Digite uma mensagem..."
            style={estilos.inputTexto}
            disabled={enviando}
          />
          <button type="submit" disabled={enviando || !texto.trim()} style={estilos.btnEnviar}>
            <Send size={20} />
          </button>
        </form>
      )}
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    background: '#e5ddd5',
    position: 'relative',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.65rem 1rem',
    background: '#1a7f37',
    color: '#fff',
    zIndex: 2,
  },
  btnVoltar: {
    background: 'none',
    border: 'none',
    color: '#fff',
    cursor: 'pointer',
    padding: '4px',
  },
  headerInfo: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
  },
  headerNome: {
    fontWeight: 600,
    fontSize: '1rem',
  },
  headerSetor: {
    fontSize: '0.75rem',
    opacity: 0.85,
  },
  headerAcoes: {
    display: 'flex',
    gap: '0.5rem',
  },
  btnAcao: {
    background: 'rgba(255,255,255,0.15)',
    border: 'none',
    color: '#fff',
    cursor: 'pointer',
    borderRadius: '6px',
    padding: '6px',
    display: 'flex',
    alignItems: 'center',
  },
  redirecionar: {
    display: 'flex',
    gap: '0.5rem',
    padding: '0.5rem 1rem',
    background: '#fff',
    borderBottom: '1px solid #eee',
    alignItems: 'center',
    flexWrap: 'wrap',
    zIndex: 2,
  },
  btnSetor: {
    padding: '4px 12px',
    background: '#6366f1',
    color: '#fff',
    border: 'none',
    borderRadius: '14px',
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: 500,
  },
  mensagens: {
    flex: 1,
    overflow: 'auto',
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  balao: {
    maxWidth: '70%',
    padding: '0.5rem 0.75rem',
    borderRadius: '8px',
    boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
    wordBreak: 'break-word',
  },
  docLink: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    color: '#1a7f37',
    textDecoration: 'none',
    fontSize: '0.85rem',
    fontWeight: 500,
    padding: '4px 0',
  },
  metaMensagem: {
    display: 'flex',
    justifyContent: 'flex-end',
    fontSize: '0.65rem',
    color: '#999',
    marginTop: '3px',
  },
  inputBar: {
    display: 'flex',
    gap: '0.5rem',
    padding: '0.6rem 0.75rem',
    background: '#f0f2f5',
    alignItems: 'center',
    position: 'relative',
  },
  btnClip: {
    background: 'none',
    border: 'none',
    color: '#666',
    cursor: 'pointer',
    padding: '4px',
  },
  inputTexto: {
    flex: 1,
    padding: '0.6rem 0.85rem',
    border: 'none',
    borderRadius: '20px',
    fontSize: '0.95rem',
    outline: 'none',
  },
  btnEnviar: {
    background: '#1a7f37',
    color: '#fff',
    border: 'none',
    borderRadius: '50%',
    width: '40px',
    height: '40px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
};
