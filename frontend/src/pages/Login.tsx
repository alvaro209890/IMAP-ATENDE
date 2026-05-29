/**
 * Tela de login dos atendentes via Supabase Auth.
 */
import { useState, type FormEvent } from 'react';
import { LogIn, TreePine } from 'lucide-react';

interface LoginProps {
  onLogin: (email: string, senha: string) => Promise<any>;
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    const error = await onLogin(email, senha);
    if (error) {
      setErro('E-mail ou senha inválidos.');
    }
    setEnviando(false);
  }

  return (
    <div style={estilos.container}>
      <form onSubmit={handleSubmit} style={estilos.form}>
        <div style={estilos.logoArea}>
          <div style={estilos.iconCircle}>
            <TreePine size={28} color="#fff" />
          </div>
          <h1 style={estilos.titulo}>IMAP Atende</h1>
          <p style={estilos.subtitulo}>Painel de atendimento</p>
        </div>

        {erro && <div style={estilos.erro}>{erro}</div>}

        <div style={estilos.campo}>
          <label style={estilos.label}>E-mail</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={estilos.input}
            placeholder="seu@email.com"
          />
        </div>

        <div style={estilos.campo}>
          <label style={estilos.label}>Senha</label>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            style={estilos.input}
            placeholder="********"
          />
        </div>

        <button type="submit" disabled={enviando} style={estilos.botao}>
          <LogIn size={18} />
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>

        <p style={estilos.rodape}>
          Engenharia Florestal e Ambiental
        </p>
      </form>
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #e8f5e9 0%, #f0f2f5 50%, #e3f2fd 100%)',
  },
  form: {
    background: '#fff',
    padding: '2.5rem 2rem',
    borderRadius: '16px',
    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
    width: '100%',
    maxWidth: '380px',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.85rem',
  },
  logoArea: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    marginBottom: '0.5rem',
  },
  iconCircle: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #1a7f37, #10b981)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '10px',
  },
  titulo: {
    margin: 0,
    fontSize: '1.5rem',
    color: '#1a7f37',
    fontWeight: 800,
    letterSpacing: '1px',
  },
  subtitulo: {
    margin: '2px 0 0',
    color: '#888',
    fontSize: '0.85rem',
  },
  campo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  label: {
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#555',
  },
  input: {
    padding: '0.65rem 0.75rem',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    fontSize: '0.95rem',
    outline: 'none',
    transition: 'border-color 0.2s',
  },
  botao: {
    marginTop: '0.5rem',
    padding: '0.75rem',
    background: 'linear-gradient(135deg, #1a7f37, #10b981)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    transition: 'opacity 0.2s',
  },
  erro: {
    background: '#fef2f2',
    color: '#dc2626',
    padding: '0.5rem 0.75rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    border: '1px solid #fecaca',
  },
  rodape: {
    textAlign: 'center',
    color: '#bbb',
    fontSize: '0.72rem',
    marginTop: '0.5rem',
  },
};
