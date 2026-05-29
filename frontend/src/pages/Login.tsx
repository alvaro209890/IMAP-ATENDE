import { useState, type FormEvent } from 'react';
import { LogIn } from 'lucide-react';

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
        <h1 style={estilos.titulo}>IMAP Atende</h1>
        <p style={estilos.subtitulo}>Painel de atendimento</p>

        {erro && <div style={estilos.erro}>{erro}</div>}

        <label style={estilos.label}>E-mail</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={estilos.input}
          placeholder="seu@email.com"
        />

        <label style={estilos.label}>Senha</label>
        <input
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
          style={estilos.input}
          placeholder="********"
        />

        <button type="submit" disabled={enviando} style={estilos.botao}>
          <LogIn size={18} />
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>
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
    background: '#f0f2f5',
  },
  form: {
    background: '#fff',
    padding: '2.5rem',
    borderRadius: '12px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    width: '100%',
    maxWidth: '380px',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  titulo: {
    margin: 0,
    fontSize: '1.5rem',
    color: '#1a7f37',
    textAlign: 'center',
  },
  subtitulo: {
    margin: '0 0 0.5rem',
    color: '#666',
    textAlign: 'center',
    fontSize: '0.9rem',
  },
  label: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#333',
  },
  input: {
    padding: '0.65rem 0.75rem',
    border: '1px solid #ddd',
    borderRadius: '6px',
    fontSize: '0.95rem',
    outline: 'none',
  },
  botao: {
    marginTop: '0.5rem',
    padding: '0.7rem',
    background: '#1a7f37',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },
  erro: {
    background: '#fee',
    color: '#c00',
    padding: '0.5rem 0.75rem',
    borderRadius: '6px',
    fontSize: '0.85rem',
  },
};
