import { useState, useEffect, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Regra {
  id: string;
  palavra_chave: string;
  setor_id: string;
  prioridade: number;
  resposta_automatica: string | null;
  ativo: boolean;
}

interface Setor {
  id: string;
  nome: string;
}

export default function Configuracoes() {
  const [regras, setRegras] = useState<Regra[]>([]);
  const [setores, setSetores] = useState<Setor[]>([]);
  const [novaRegra, setNovaRegra] = useState({ palavra_chave: '', setor_id: '', prioridade: 5, resposta_automatica: '' });
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    carregar();
  }, []);

  async function carregar() {
    const [regrasResp, setoresResp] = await Promise.all([
      supabase.from('regras_roteamento').select('*').order('prioridade', { ascending: false }),
      supabase.from('setores').select('id, nome'),
    ]);
    setRegras(regrasResp.data || []);
    setSetores(setoresResp.data || []);
    if (setoresResp.data?.[0] && !novaRegra.setor_id) {
      setNovaRegra((prev) => ({ ...prev, setor_id: setoresResp.data![0].id }));
    }
  }

  async function adicionarRegra(e: FormEvent) {
    e.preventDefault();
    if (!novaRegra.palavra_chave.trim() || !novaRegra.setor_id) return;
    setSalvando(true);

    const { error } = await supabase.from('regras_roteamento').insert({
      palavra_chave: novaRegra.palavra_chave.trim().toLowerCase(),
      setor_id: novaRegra.setor_id,
      prioridade: novaRegra.prioridade,
      resposta_automatica: novaRegra.resposta_automatica.trim() || null,
      ativo: true,
    });

    if (error) {
      alert('Erro ao salvar: ' + error.message);
    } else {
      setNovaRegra({ palavra_chave: '', setor_id: novaRegra.setor_id, prioridade: 5, resposta_automatica: '' });
      await carregar();
    }
    setSalvando(false);
  }

  async function removerRegra(id: string) {
    if (!confirm('Remover esta regra?')) return;
    await supabase.from('regras_roteamento').delete().eq('id', id);
    await carregar();
  }

  async function toggleAtivo(regra: Regra) {
    await supabase
      .from('regras_roteamento')
      .update({ ativo: !regra.ativo })
      .eq('id', regra.id);
    await carregar();
  }

  function nomeSetor(id: string): string {
    return setores.find((s) => s.id === id)?.nome || '?';
  }

  return (
    <div style={estilos.container}>
      <h2 style={estilos.titulo}>Regras de Roteamento</h2>
      <p style={estilos.desc}>
        Gerencie as palavras-chave que direcionam conversas para cada setor automaticamente.
      </p>

      {/* Form nova regra */}
      <form onSubmit={adicionarRegra} style={estilos.form}>
        <input
          placeholder="Palavra-chave"
          value={novaRegra.palavra_chave}
          onChange={(e) => setNovaRegra({ ...novaRegra, palavra_chave: e.target.value })}
          required
          style={estilos.input}
        />
        <select
          value={novaRegra.setor_id}
          onChange={(e) => setNovaRegra({ ...novaRegra, setor_id: e.target.value })}
          style={estilos.select}
        >
          {setores.map((s) => (
            <option key={s.id} value={s.id}>{s.nome}</option>
          ))}
        </select>
        <input
          type="number"
          placeholder="Prioridade"
          value={novaRegra.prioridade}
          onChange={(e) => setNovaRegra({ ...novaRegra, prioridade: Number(e.target.value) })}
          min={0}
          max={100}
          style={{ ...estilos.input, width: '80px' }}
        />
        <input
          placeholder="Resposta automática (opcional)"
          value={novaRegra.resposta_automatica}
          onChange={(e) => setNovaRegra({ ...novaRegra, resposta_automatica: e.target.value })}
          style={{ ...estilos.input, flex: 2 }}
        />
        <button type="submit" disabled={salvando} style={estilos.btnAdd}>
          <Plus size={16} />
          Adicionar
        </button>
      </form>

      {/* Tabela */}
      <div style={estilos.tabela}>
        <div style={estilos.cabecalho}>
          <span style={{ flex: 1 }}>Palavra-chave</span>
          <span style={{ width: '120px' }}>Setor</span>
          <span style={{ width: '60px', textAlign: 'center' }}>Prio</span>
          <span style={{ flex: 2 }}>Resposta</span>
          <span style={{ width: '80px', textAlign: 'center' }}>Ativo</span>
          <span style={{ width: '40px' }}></span>
        </div>
        {regras.map((r) => (
          <div key={r.id} style={{ ...estilos.linha, opacity: r.ativo ? 1 : 0.5 }}>
            <span style={{ flex: 1, fontWeight: 600 }}>{r.palavra_chave}</span>
            <span style={{ width: '120px' }}>{nomeSetor(r.setor_id)}</span>
            <span style={{ width: '60px', textAlign: 'center' }}>{r.prioridade}</span>
            <span style={{ flex: 2, fontSize: '0.8rem', color: '#666' }}>
              {r.resposta_automatica || '—'}
            </span>
            <span style={{ width: '80px', textAlign: 'center' }}>
              <input
                type="checkbox"
                checked={r.ativo}
                onChange={() => toggleAtivo(r)}
              />
            </span>
            <button onClick={() => removerRegra(r.id)} style={estilos.btnRemover}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  container: {
    padding: '1.5rem',
    maxWidth: '960px',
    margin: '0 auto',
  },
  titulo: {
    margin: '0 0 0.25rem',
    color: '#1a1a1a',
  },
  desc: {
    color: '#666',
    fontSize: '0.9rem',
    marginBottom: '1rem',
  },
  form: {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
    marginBottom: '1.5rem',
    alignItems: 'center',
  },
  input: {
    padding: '0.5rem 0.65rem',
    border: '1px solid #ddd',
    borderRadius: '6px',
    fontSize: '0.85rem',
    flex: 1,
    minWidth: '120px',
  },
  select: {
    padding: '0.5rem',
    border: '1px solid #ddd',
    borderRadius: '6px',
    fontSize: '0.85rem',
    width: '140px',
  },
  btnAdd: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '0.5rem 1rem',
    background: '#1a7f37',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '0.85rem',
  },
  tabela: {
    border: '1px solid #eee',
    borderRadius: '8px',
    overflow: 'hidden',
  },
  cabecalho: {
    display: 'flex',
    gap: '0.5rem',
    padding: '0.6rem 0.75rem',
    background: '#f8f8f8',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: '#666',
    textTransform: 'uppercase',
  },
  linha: {
    display: 'flex',
    gap: '0.5rem',
    padding: '0.55rem 0.75rem',
    borderTop: '1px solid #f0f0f0',
    alignItems: 'center',
    fontSize: '0.85rem',
  },
  btnRemover: {
    background: 'none',
    border: 'none',
    color: '#e11d48',
    cursor: 'pointer',
    padding: '4px',
    width: '40px',
    display: 'flex',
    justifyContent: 'center',
  },
};
