/**
 * Dashboard com métricas de atendimento.
 * Mostra quantidade de conversas por setor, por status,
 * e atividade recente.
 */
import { useState, useEffect } from 'react';
import { BarChart3, Users, MessageSquare, Clock, TrendingUp } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface MetricaSetor {
  nome: string;
  abertas: number;
  aguardando: number;
  atribuidas: number;
  encerradas_hoje: number;
}

interface MetricaGeral {
  total_conversas_ativas: number;
  total_mensagens_hoje: number;
  total_contatos: number;
  conversas_encerradas_hoje: number;
}

export default function Dashboard() {
  const [metricas, setMetricas] = useState<MetricaGeral | null>(null);
  const [porSetor, setPorSetor] = useState<MetricaSetor[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    carregarMetricas();
    const intervalo = setInterval(carregarMetricas, 30000); // Atualiza a cada 30s
    return () => clearInterval(intervalo);
  }, []);

  async function carregarMetricas() {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const hojeISO = hoje.toISOString();

    const [conversasRes, mensagensHojeRes, contatosRes, setoresRes, encerradasRes] = await Promise.all([
      supabase.from('conversas').select('id, setor_id, status, setores(nome)').in('status', ['aberta', 'aguardando', 'atribuida']),
      supabase.from('mensagens').select('id', { count: 'exact', head: true }).gte('criada_em', hojeISO),
      supabase.from('contatos').select('id', { count: 'exact', head: true }),
      supabase.from('setores').select('id, nome'),
      supabase.from('conversas').select('id, setor_id, setores(nome)').eq('status', 'encerrada').gte('atualizada_em', hojeISO),
    ]);

    const conversasAtivas = conversasRes.data || [];
    const setores = setoresRes.data || [];
    const encerradasHoje = encerradasRes.data || [];

    setMetricas({
      total_conversas_ativas: conversasAtivas.length,
      total_mensagens_hoje: mensagensHojeRes.count || 0,
      total_contatos: contatosRes.count || 0,
      conversas_encerradas_hoje: encerradasHoje.length,
    });

    const metricasSetor: MetricaSetor[] = setores.map((s: any) => {
      const doSetor = conversasAtivas.filter((c: any) => c.setor_id === s.id);
      const encerradasDoSetor = encerradasHoje.filter((c: any) => c.setor_id === s.id);
      return {
        nome: s.nome,
        abertas: doSetor.filter((c: any) => c.status === 'aberta').length,
        aguardando: doSetor.filter((c: any) => c.status === 'aguardando').length,
        atribuidas: doSetor.filter((c: any) => c.status === 'atribuida').length,
        encerradas_hoje: encerradasDoSetor.length,
      };
    });

    setPorSetor(metricasSetor);
    setCarregando(false);
  }

  if (carregando) {
    return <div style={{ padding: '2rem', color: '#666' }}>Carregando métricas...</div>;
  }

  return (
    <div style={estilos.container}>
      <h2 style={estilos.titulo}>
        <BarChart3 size={22} />
        Dashboard
      </h2>

      {/* Cards gerais */}
      <div style={estilos.cards}>
        <div style={{ ...estilos.card, borderLeft: '4px solid #3b82f6' }}>
          <MessageSquare size={28} color="#3b82f6" />
          <div>
            <div style={estilos.cardValor}>{metricas?.total_conversas_ativas || 0}</div>
            <div style={estilos.cardLabel}>Conversas ativas</div>
          </div>
        </div>
        <div style={{ ...estilos.card, borderLeft: '4px solid #10b981' }}>
          <TrendingUp size={28} color="#10b981" />
          <div>
            <div style={estilos.cardValor}>{metricas?.conversas_encerradas_hoje || 0}</div>
            <div style={estilos.cardLabel}>Encerradas hoje</div>
          </div>
        </div>
        <div style={{ ...estilos.card, borderLeft: '4px solid #f59e0b' }}>
          <Clock size={28} color="#f59e0b" />
          <div>
            <div style={estilos.cardValor}>{metricas?.total_mensagens_hoje || 0}</div>
            <div style={estilos.cardLabel}>Mensagens hoje</div>
          </div>
        </div>
        <div style={{ ...estilos.card, borderLeft: '4px solid #6366f1' }}>
          <Users size={28} color="#6366f1" />
          <div>
            <div style={estilos.cardValor}>{metricas?.total_contatos || 0}</div>
            <div style={estilos.cardLabel}>Contatos totais</div>
          </div>
        </div>
      </div>

      {/* Tabela por setor */}
      <h3 style={{ margin: '1.5rem 0 0.75rem', color: '#333', fontSize: '1rem' }}>Conversas por setor</h3>
      <div style={estilos.tabela}>
        <div style={estilos.tabelaHeader}>
          <span style={{ flex: 1 }}>Setor</span>
          <span style={estilos.colNum}>Abertas</span>
          <span style={estilos.colNum}>Aguardando</span>
          <span style={estilos.colNum}>Em atendimento</span>
          <span style={estilos.colNum}>Encerradas hoje</span>
        </div>
        {porSetor.map((s) => (
          <div key={s.nome} style={estilos.tabelaRow}>
            <span style={{ flex: 1, fontWeight: 600 }}>{s.nome}</span>
            <span style={estilos.colNum}>
              <span style={{ ...estilos.pill, background: '#f59e0b' }}>{s.abertas}</span>
            </span>
            <span style={estilos.colNum}>
              <span style={{ ...estilos.pill, background: '#3b82f6' }}>{s.aguardando}</span>
            </span>
            <span style={estilos.colNum}>
              <span style={{ ...estilos.pill, background: '#10b981' }}>{s.atribuidas}</span>
            </span>
            <span style={estilos.colNum}>
              <span style={{ ...estilos.pill, background: '#6b7280' }}>{s.encerradas_hoje}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  container: {
    padding: '1.5rem',
    maxWidth: '900px',
    margin: '0 auto',
  },
  titulo: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    margin: '0 0 1.25rem',
    color: '#1a1a1a',
    fontSize: '1.3rem',
  },
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '1rem',
  },
  card: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '1rem 1.25rem',
    background: '#fff',
    borderRadius: '10px',
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  cardValor: {
    fontSize: '1.6rem',
    fontWeight: 700,
    color: '#1a1a1a',
    lineHeight: 1,
  },
  cardLabel: {
    fontSize: '0.75rem',
    color: '#888',
    marginTop: '2px',
  },
  tabela: {
    background: '#fff',
    borderRadius: '10px',
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
    overflow: 'hidden',
  },
  tabelaHeader: {
    display: 'flex',
    padding: '0.6rem 1rem',
    background: '#f8f8f8',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: '#666',
    textTransform: 'uppercase',
    gap: '0.5rem',
  },
  tabelaRow: {
    display: 'flex',
    padding: '0.65rem 1rem',
    borderTop: '1px solid #f0f0f0',
    alignItems: 'center',
    fontSize: '0.9rem',
    gap: '0.5rem',
  },
  colNum: {
    width: '110px',
    textAlign: 'center',
    display: 'flex',
    justifyContent: 'center',
  },
  pill: {
    display: 'inline-block',
    minWidth: '24px',
    padding: '2px 8px',
    borderRadius: '10px',
    color: '#fff',
    fontSize: '0.8rem',
    fontWeight: 600,
    textAlign: 'center',
  },
};
