/**
 * Painel de respostas rápidas — mensagens pré-definidas que o atendente
 * pode clicar para preencher o campo de texto instantaneamente.
 */
import { useState } from 'react';
import { Zap, ChevronDown, ChevronUp } from 'lucide-react';

const RESPOSTAS: { categoria: string; itens: string[] }[] = [
  {
    categoria: 'Saudações',
    itens: [
      'Olá! Como posso te ajudar?',
      'Bom dia! Em que posso te ajudar?',
      'Boa tarde! Estou à disposição.',
      'Obrigado(a) pelo contato! Vou verificar isso para você.',
    ],
  },
  {
    categoria: 'Informações',
    itens: [
      'Vou verificar e te retorno em instantes.',
      'Pode me enviar o número do protocolo/processo?',
      'Pode me informar o nome completo do proprietário?',
      'Pode me enviar a localização ou coordenadas da propriedade?',
    ],
  },
  {
    categoria: 'Administrativo',
    itens: [
      'Estou preparando o recibo, envio em instantes.',
      'O boleto foi gerado e estou enviando agora.',
      'O contrato está em análise, retorno em breve.',
      'Nosso horário de atendimento é de segunda a sexta, das 8h às 17h.',
    ],
  },
  {
    categoria: 'Encerramento',
    itens: [
      'Posso te ajudar em algo mais?',
      'Fico à disposição caso precise de algo!',
      'Obrigado(a) pela preferência! Tenha um ótimo dia.',
      'Qualquer dúvida, é só chamar. Até mais!',
    ],
  },
];

interface Props {
  onSelecionar: (texto: string) => void;
}

export default function RespostasRapidas({ onSelecionar }: Props) {
  const [aberto, setAberto] = useState(false);
  const [categoriaAberta, setCategoriaAberta] = useState<string | null>(null);

  if (!aberto) {
    return (
      <button onClick={() => setAberto(true)} style={estilos.btnToggle} title="Respostas rápidas">
        <Zap size={16} />
      </button>
    );
  }

  return (
    <div style={estilos.painel}>
      <div style={estilos.painelHeader}>
        <Zap size={14} />
        <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>Respostas rápidas</span>
        <button onClick={() => setAberto(false)} style={estilos.btnFechar}>✕</button>
      </div>
      {RESPOSTAS.map((cat) => (
        <div key={cat.categoria}>
          <button
            onClick={() => setCategoriaAberta(categoriaAberta === cat.categoria ? null : cat.categoria)}
            style={estilos.btnCategoria}
          >
            <span>{cat.categoria}</span>
            {categoriaAberta === cat.categoria ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {categoriaAberta === cat.categoria && (
            <div style={estilos.itens}>
              {cat.itens.map((item, i) => (
                <button
                  key={i}
                  onClick={() => { onSelecionar(item); setAberto(false); }}
                  style={estilos.btnItem}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  btnToggle: {
    background: '#f59e0b',
    color: '#fff',
    border: 'none',
    borderRadius: '50%',
    width: '32px',
    height: '32px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  painel: {
    position: 'absolute',
    bottom: '60px',
    left: '10px',
    width: '320px',
    maxHeight: '350px',
    background: '#fff',
    borderRadius: '10px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
    overflow: 'auto',
    zIndex: 10,
  },
  painelHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '0.5rem 0.75rem',
    borderBottom: '1px solid #eee',
    color: '#f59e0b',
  },
  btnFechar: {
    marginLeft: 'auto',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '0.85rem',
    color: '#999',
  },
  btnCategoria: {
    width: '100%',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.5rem 0.75rem',
    background: '#f8f8f8',
    border: 'none',
    borderBottom: '1px solid #eee',
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#333',
  },
  itens: {
    display: 'flex',
    flexDirection: 'column',
  },
  btnItem: {
    padding: '0.45rem 0.75rem 0.45rem 1.25rem',
    background: 'none',
    border: 'none',
    borderBottom: '1px solid #f5f5f5',
    cursor: 'pointer',
    fontSize: '0.8rem',
    color: '#555',
    textAlign: 'left',
    lineHeight: 1.4,
  },
};
