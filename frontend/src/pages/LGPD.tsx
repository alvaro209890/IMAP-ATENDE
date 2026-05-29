/**
 * Painel de gestão LGPD — visualizar solicitações dos titulares,
 * consentimentos registrados, e criar novas solicitações.
 */
import { useState, useEffect, type FormEvent } from 'react';
import { Shield, Plus, CheckCircle, Clock, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Solicitacao {
  id: string;
  tipo: string;
  status: string;
  descricao: string | null;
  criado_em: string;
  concluido_em: string | null;
  contato_nome: string | null;
  contato_numero: string;
  atendente_nome: string | null;
}

const TIPOS_LABEL: Record<string, string> = {
  acesso: 'Acesso aos dados',
  exclusao: 'Exclusão de dados',
  retificacao: 'Retificação',
  portabilidade: 'Portabilidade',
  revogacao: 'Revogação de consentimento',
};

const STATUS_CORES: Record<string, string> = {
  pendente: '#f59e0b',
  em_andamento: '#3b82f6',
  concluida: '#10b981',
  recusada: '#ef4444',
};

export default function LGPD() {
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([]);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [contatos, setContatos] = useState<any[]>([]);
  const [form, setForm] = useState({ contato_id: '', tipo: 'acesso', descricao: '' });

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    const { data } = await supabase
      .from('lgpd_solicitacoes')
      .select('*, contatos(nome, numero_whatsapp), atendentes(nome)')
      .order('criado_em', { ascending: false });

    setSolicitacoes(
      (data || []).map((s: any) => ({
        id: s.id,
        tipo: s.tipo,
        status: s.status,
        descricao: s.descricao,
        criado_em: s.criado_em,
        concluido_em: s.concluido_em,
        contato_nome: s.contatos?.nome || null,
        contato_numero: s.contatos?.numero_whatsapp || '',
        atendente_nome: s.atendentes?.nome || null,
      }))
    );
    setCarregando(false);
  }

  async function abrirForm() {
    const { data } = await supabase.from('contatos').select('id, nome, numero_whatsapp').order('nome');
    setContatos(data || []);
    setMostrarForm(true);
  }

  async function criarSolicitacao(e: FormEvent) {
    e.preventDefault();
    if (!form.contato_id) return;

    const { error } = await supabase.from('lgpd_solicitacoes').insert({
      contato_id: form.contato_id,
      tipo: form.tipo,
      descricao: form.descricao || null,
      status: 'pendente',
    });

    if (error) {
      alert('Erro: ' + error.message);
      return;
    }

    setMostrarForm(false);
    setForm({ contato_id: '', tipo: 'acesso', descricao: '' });
    await carregar();
  }

  async function atualizarStatus(id: string, novoStatus: string) {
    await supabase.from('lgpd_solicitacoes').update({
      status: novoStatus,
      concluido_em: novoStatus === 'concluida' || novoStatus === 'recusada' ? new Date().toISOString() : null,
    }).eq('id', id);
    await carregar();
  }

  function formatarData(iso: string): string {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  const filtradas = busca.trim()
    ? solicitacoes.filter((s) => {
        const termo = busca.toLowerCase();
        return (
          (s.contato_nome || '').toLowerCase().includes(termo) ||
          s.contato_numero.includes(termo) ||
          s.tipo.includes(termo)
        );
      })
    : solicitacoes;

  return (
    <div style={estilos.container}>
      <div style={estilos.headerArea}>
        <h2 style={estilos.titulo}>
          <Shield size={22} />
          LGPD — Solicitações dos Titulares
        </h2>
        <button onClick={abrirForm} style={estilos.btnNova}>
          <Plus size={16} />
          Nova solicitação
        </button>
      </div>

      <p style={estilos.desc}>
        Gerencie pedidos de acesso, exclusão, retificação e portabilidade conforme a Lei 13.709/2018 (LGPD).
        O prazo legal para resposta é de 15 dias.
      </p>

      {/* Form nova solicitação */}
      {mostrarForm && (
        <form onSubmit={criarSolicitacao} style={estilos.formArea}>
          <select
            value={form.contato_id}
            onChange={(e) => setForm({ ...form, contato_id: e.target.value })}
            required
            style={estilos.input}
          >
            <option value="">Selecione o contato...</option>
            {contatos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome || c.numero_whatsapp?.replace('@s.whatsapp.net', '')}
              </option>
            ))}
          </select>
          <select
            value={form.tipo}
            onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            style={estilos.input}
          >
            {Object.entries(TIPOS_LABEL).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
          <input
            placeholder="Descrição (opcional)"
            value={form.descricao}
            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
            style={estilos.input}
          />
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="submit" style={estilos.btnSalvar}>Criar</button>
            <button type="button" onClick={() => setMostrarForm(false)} style={estilos.btnCancelar}>Cancelar</button>
          </div>
        </form>
      )}

      {/* Busca */}
      <div style={estilos.buscaContainer}>
        <Search size={16} color="#999" />
        <input
          placeholder="Buscar por nome ou número..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          style={estilos.inputBusca}
        />
      </div>

      {/* Lista */}
      {carregando ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#999' }}>Carregando...</div>
      ) : filtradas.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#999' }}>
          {busca ? 'Nenhum resultado' : 'Nenhuma solicitação registrada'}
        </div>
      ) : (
        <div style={estilos.lista}>
          {filtradas.map((s) => (
            <div key={s.id} style={estilos.card}>
              <div style={estilos.cardTop}>
                <span style={estilos.cardNome}>
                  {s.contato_nome || s.contato_numero.replace('@s.whatsapp.net', '')}
                </span>
                <span style={{ ...estilos.statusPill, background: STATUS_CORES[s.status] || '#999' }}>
                  {s.status.replace('_', ' ')}
                </span>
              </div>
              <div style={estilos.cardTipo}>
                <Shield size={13} />
                {TIPOS_LABEL[s.tipo] || s.tipo}
              </div>
              {s.descricao && <div style={estilos.cardDesc}>{s.descricao}</div>}
              <div style={estilos.cardMeta}>
                <Clock size={11} />
                Criada: {formatarData(s.criado_em)}
                {s.concluido_em && <> — Concluída: {formatarData(s.concluido_em)}</>}
                {s.atendente_nome && <> — Por: {s.atendente_nome}</>}
              </div>
              {s.status !== 'concluida' && s.status !== 'recusada' && (
                <div style={estilos.cardAcoes}>
                  {s.status === 'pendente' && (
                    <button onClick={() => atualizarStatus(s.id, 'em_andamento')} style={estilos.btnAcaoCard}>
                      Iniciar
                    </button>
                  )}
                  <button onClick={() => atualizarStatus(s.id, 'concluida')} style={{ ...estilos.btnAcaoCard, background: '#10b981' }}>
                    <CheckCircle size={13} />
                    Concluir
                  </button>
                  <button onClick={() => atualizarStatus(s.id, 'recusada')} style={{ ...estilos.btnAcaoCard, background: '#ef4444' }}>
                    Recusar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  container: { padding: '1.5rem', maxWidth: '900px', margin: '0 auto' },
  headerArea: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' },
  titulo: { display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '1.2rem', color: '#1a1a1a' },
  btnNova: { display: 'flex', alignItems: 'center', gap: '4px', padding: '0.5rem 1rem', background: '#1a7f37', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' },
  desc: { color: '#666', fontSize: '0.85rem', margin: '0.5rem 0 1rem' },
  formArea: { display: 'flex', flexDirection: 'column', gap: '8px', padding: '1rem', background: '#f8f8f8', borderRadius: '10px', marginBottom: '1rem' },
  input: { padding: '0.5rem 0.65rem', border: '1px solid #ddd', borderRadius: '6px', fontSize: '0.85rem' },
  btnSalvar: { padding: '0.5rem 1.25rem', background: '#1a7f37', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' },
  btnCancelar: { padding: '0.5rem 1.25rem', background: '#e5e5e5', color: '#333', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' },
  buscaContainer: { display: 'flex', alignItems: 'center', gap: '8px', padding: '0.45rem 0.75rem', background: '#f0f2f5', borderRadius: '20px', marginBottom: '1rem' },
  inputBusca: { flex: 1, border: 'none', background: 'none', outline: 'none', fontSize: '0.85rem' },
  lista: { display: 'flex', flexDirection: 'column', gap: '10px' },
  card: { background: '#fff', borderRadius: '10px', padding: '0.85rem 1rem', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' },
  cardTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  cardNome: { fontWeight: 600, fontSize: '0.95rem' },
  statusPill: { fontSize: '0.7rem', color: '#fff', padding: '2px 10px', borderRadius: '10px', fontWeight: 600, textTransform: 'capitalize' as const },
  cardTipo: { display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.82rem', color: '#6366f1', fontWeight: 500, marginTop: '4px' },
  cardDesc: { fontSize: '0.8rem', color: '#666', marginTop: '4px' },
  cardMeta: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: '#999', marginTop: '6px' },
  cardAcoes: { display: 'flex', gap: '6px', marginTop: '8px' },
  btnAcaoCard: { display: 'flex', alignItems: 'center', gap: '4px', padding: '3px 10px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 500 },
};
