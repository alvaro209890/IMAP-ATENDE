/**
 * Painel lateral com detalhes completos da conversa:
 * protocolo, dados do contato, setor, atendente, timestamps,
 * e ações (redirecionar para qualquer setor).
 */
import { useState, useEffect } from 'react';
import { X, User, Phone, Mail, MapPin, FileText, Clock, Tag, RefreshCw, Shield } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Props {
  conversaId: string;
  onFechar: () => void;
  onRedirecionado: () => void;
}

export default function DetalhesConversa({ conversaId, onFechar, onRedirecionado }: Props) {
  const [conversa, setConversa] = useState<any>(null);
  const [contato, setContato] = useState<any>(null);
  const [setores, setSetores] = useState<any[]>([]);
  const [atendentes, setAtendentes] = useState<any[]>([]);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({ nome: '', email: '', cidade: '', observacoes: '', tags: '' });
  const [totalMensagens, setTotalMensagens] = useState(0);

  useEffect(() => {
    carregar();
  }, [conversaId]);

  async function carregar() {
    const [convRes, setoresRes, atendentesRes] = await Promise.all([
      supabase.from('conversas').select('*, contatos(*), setores(nome), atendentes(nome)').eq('id', conversaId).single(),
      supabase.from('setores').select('id, nome'),
      supabase.from('atendentes').select('id, nome, setor_id, setores(nome)').eq('ativo', true),
    ]);

    if (convRes.data) {
      setConversa(convRes.data);
      setContato(convRes.data.contatos);
      setForm({
        nome: convRes.data.contatos?.nome || '',
        email: convRes.data.contatos?.email || '',
        cidade: convRes.data.contatos?.cidade || '',
        observacoes: convRes.data.contatos?.observacoes || '',
        tags: (convRes.data.contatos?.tags || []).join(', '),
      });
    }
    setSetores(setoresRes.data || []);
    setAtendentes(atendentesRes.data || []);

    const { count } = await supabase
      .from('mensagens')
      .select('id', { count: 'exact', head: true })
      .eq('conversa_id', conversaId);
    setTotalMensagens(count || 0);
  }

  async function salvarContato() {
    if (!contato) return;
    await supabase.from('contatos').update({
      nome: form.nome || null,
      email: form.email || null,
      cidade: form.cidade || null,
      observacoes: form.observacoes || null,
      tags: form.tags ? form.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
    }).eq('id', contato.id);
    setEditando(false);
    await carregar();
  }

  async function redirecionar(novoSetorId: string) {
    await supabase.from('conversas').update({
      setor_id: novoSetorId,
      atendente_id: null,
      status: 'aguardando',
    }).eq('id', conversaId);
    onRedirecionado();
  }

  async function atribuirPara(atendenteId: string) {
    await supabase.from('conversas').update({
      atendente_id: atendenteId,
      status: 'atribuida',
    }).eq('id', conversaId);
    await carregar();
  }

  function formatarData(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  if (!conversa || !contato) return null;

  const numero = contato.numero_whatsapp?.replace('@s.whatsapp.net', '') || '';

  return (
    <div style={estilos.painel}>
      <div style={estilos.header}>
        <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Detalhes</span>
        <button onClick={onFechar} style={estilos.btnFechar}><X size={18} /></button>
      </div>

      <div style={estilos.conteudo}>
        {/* Protocolo */}
        <div style={estilos.protocolo}>
          <FileText size={16} />
          <span>Protocolo: <strong>{conversa.protocolo || '—'}</strong></span>
        </div>

        {/* Contato */}
        <div style={estilos.secao}>
          <div style={estilos.secaoHeader}>
            <User size={14} />
            <span>Contato</span>
            <button onClick={() => setEditando(!editando)} style={estilos.btnEditar}>
              {editando ? 'Cancelar' : 'Editar'}
            </button>
          </div>

          {editando ? (
            <div style={estilos.formEdit}>
              <input placeholder="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} style={estilos.inputEdit} />
              <input placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={estilos.inputEdit} />
              <input placeholder="Cidade" value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} style={estilos.inputEdit} />
              <input placeholder="Tags (separadas por vírgula)" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} style={estilos.inputEdit} />
              <textarea placeholder="Observações" value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} style={{ ...estilos.inputEdit, minHeight: '60px', resize: 'vertical' }} />
              <button onClick={salvarContato} style={estilos.btnSalvar}>Salvar</button>
            </div>
          ) : (
            <div style={estilos.dadosList}>
              <div style={estilos.dado}><User size={12} /> {contato.nome || 'Sem nome'}</div>
              <div style={estilos.dado}><Phone size={12} /> {numero}</div>
              {contato.email && <div style={estilos.dado}><Mail size={12} /> {contato.email}</div>}
              {contato.cidade && <div style={estilos.dado}><MapPin size={12} /> {contato.cidade}</div>}
              {contato.tags?.length > 0 && (
                <div style={estilos.dado}>
                  <Tag size={12} />
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    {contato.tags.map((t: string, i: number) => (
                      <span key={i} style={estilos.tagPill}>{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {contato.observacoes && (
                <div style={{ ...estilos.dado, flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '0.7rem', color: '#999' }}>Observações:</span>
                  <span>{contato.observacoes}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Conversa */}
        <div style={estilos.secao}>
          <div style={estilos.secaoHeader}>
            <Clock size={14} />
            <span>Conversa</span>
          </div>
          <div style={estilos.dadosList}>
            <div style={estilos.dado}>Status: <strong>{conversa.status}</strong></div>
            <div style={estilos.dado}>Setor: <strong>{(conversa as any).setores?.nome || '—'}</strong></div>
            <div style={estilos.dado}>Atendente: <strong>{(conversa as any).atendentes?.nome || 'Nenhum'}</strong></div>
            <div style={estilos.dado}>Assunto: {conversa.assunto || '—'}</div>
            <div style={estilos.dado}>Mensagens: <strong>{totalMensagens}</strong></div>
            <div style={estilos.dado}><Clock size={11} /> Criada: {formatarData(conversa.criada_em)}</div>
            <div style={estilos.dado}><Clock size={11} /> Última msg: {formatarData(conversa.ultima_mensagem_em)}</div>
          </div>
        </div>

        {/* Redirecionar (qualquer atendente pode) */}
        {conversa.status !== 'encerrada' && (
          <div style={estilos.secao}>
            <div style={estilos.secaoHeader}>
              <RefreshCw size={14} />
              <span>Redirecionar</span>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {setores.map((s) => (
                <button
                  key={s.id}
                  onClick={() => redirecionar(s.id)}
                  disabled={s.id === conversa.setor_id}
                  style={{
                    ...estilos.btnSetor,
                    opacity: s.id === conversa.setor_id ? 0.4 : 1,
                  }}
                >
                  {s.nome}
                </button>
              ))}
            </div>

            <div style={estilos.secaoHeader2}>
              <User size={14} />
              <span>Atribuir para</span>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {atendentes.map((a) => (
                <button
                  key={a.id}
                  onClick={() => atribuirPara(a.id)}
                  disabled={a.id === conversa.atendente_id}
                  style={{
                    ...estilos.btnSetor,
                    background: '#3b82f6',
                    opacity: a.id === conversa.atendente_id ? 0.4 : 1,
                  }}
                >
                  {a.nome}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* LGPD */}
        <div style={estilos.secao}>
          <div style={estilos.secaoHeader}>
            <Shield size={14} />
            <span>LGPD</span>
          </div>
          <div style={estilos.dadosList}>
            <div style={estilos.dado}>Primeiro contato: {formatarData(contato.primeiro_contato)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  painel: {
    width: '320px',
    borderLeft: '1px solid #e5e5e5',
    background: '#fafafa',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    flexShrink: 0,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.65rem 0.85rem',
    borderBottom: '1px solid #e5e5e5',
    background: '#fff',
  },
  btnFechar: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#666',
    padding: '2px',
  },
  conteudo: {
    flex: 1,
    overflow: 'auto',
    padding: '0.75rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  protocolo: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '0.6rem 0.75rem',
    background: '#1a7f37',
    color: '#fff',
    borderRadius: '8px',
    fontSize: '0.85rem',
  },
  secao: {
    background: '#fff',
    borderRadius: '8px',
    padding: '0.65rem 0.75rem',
    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
  },
  secaoHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#555',
    marginBottom: '8px',
  },
  secaoHeader2: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#555',
    marginBottom: '6px',
    marginTop: '10px',
  },
  dadosList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
  },
  dado: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '0.8rem',
    color: '#444',
  },
  tagPill: {
    fontSize: '0.7rem',
    background: '#e0e7ff',
    color: '#4338ca',
    padding: '1px 7px',
    borderRadius: '8px',
    fontWeight: 500,
  },
  formEdit: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  inputEdit: {
    padding: '0.4rem 0.6rem',
    border: '1px solid #e0e0e0',
    borderRadius: '6px',
    fontSize: '0.8rem',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  btnEditar: {
    marginLeft: 'auto',
    background: 'none',
    border: 'none',
    color: '#3b82f6',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  btnSalvar: {
    padding: '0.4rem',
    background: '#1a7f37',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: 600,
  },
  btnSetor: {
    padding: '3px 10px',
    background: '#6366f1',
    color: '#fff',
    border: 'none',
    borderRadius: '12px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 500,
  },
};
