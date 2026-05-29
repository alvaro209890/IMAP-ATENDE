import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { MessageSquare, Settings, LogOut } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import Login from './pages/Login';
import Conversas from './pages/Conversas';
import Chat from './pages/Chat';
import Configuracoes from './pages/Configuracoes';

function App() {
  const { user, atendente, carregando, login, logout } = useAuth();

  if (carregando) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#666' }}>
        Carregando...
      </div>
    );
  }

  if (!user || !atendente) {
    return <Login onLogin={login} />;
  }

  return (
    <BrowserRouter>
      <div style={estilos.layout}>
        {/* Sidebar */}
        <nav style={estilos.sidebar}>
          <div style={estilos.logo}>
            <span style={estilos.logoTexto}>IMAP</span>
            <span style={estilos.logoSub}>Atende</span>
          </div>

          <div style={estilos.navLinks}>
            <NavLink to="/" end style={({ isActive }) => ({ ...estilos.link, background: isActive ? 'rgba(255,255,255,0.15)' : 'transparent' })}>
              <MessageSquare size={18} />
              Conversas
            </NavLink>
            {atendente.eh_recepcao && (
              <NavLink to="/configuracoes" style={({ isActive }) => ({ ...estilos.link, background: isActive ? 'rgba(255,255,255,0.15)' : 'transparent' })}>
                <Settings size={18} />
                Regras
              </NavLink>
            )}
          </div>

          <div style={estilos.userInfo}>
            <span style={estilos.userName}>{atendente.nome}</span>
            <span style={estilos.userRole}>{atendente.setor_nome}</span>
            <button onClick={logout} style={estilos.btnLogout}>
              <LogOut size={16} />
              Sair
            </button>
          </div>
        </nav>

        {/* Conteúdo */}
        <main style={estilos.main}>
          <Routes>
            <Route
              path="/"
              element={
                <Conversas
                  setorId={atendente.setor_id}
                  ehRecepcao={atendente.eh_recepcao}
                />
              }
            />
            <Route
              path="/chat/:conversaId"
              element={
                <Chat
                  atendenteId={atendente.id}
                  ehRecepcao={atendente.eh_recepcao}
                />
              }
            />
            {atendente.eh_recepcao && (
              <Route path="/configuracoes" element={<Configuracoes />} />
            )}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;

const estilos: Record<string, React.CSSProperties> = {
  layout: {
    display: 'flex',
    height: '100vh',
    overflow: 'hidden',
  },
  sidebar: {
    width: '220px',
    background: '#1a7f37',
    color: '#fff',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
  },
  logo: {
    padding: '1.25rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    borderBottom: '1px solid rgba(255,255,255,0.15)',
  },
  logoTexto: {
    fontSize: '1.4rem',
    fontWeight: 800,
    letterSpacing: '2px',
  },
  logoSub: {
    fontSize: '0.8rem',
    opacity: 0.8,
    marginTop: '-2px',
  },
  navLinks: {
    flex: 1,
    padding: '0.75rem 0.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  link: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '0.6rem 0.75rem',
    borderRadius: '8px',
    color: '#fff',
    textDecoration: 'none',
    fontSize: '0.9rem',
    fontWeight: 500,
    transition: 'background 0.15s',
  },
  userInfo: {
    padding: '0.75rem 1rem',
    borderTop: '1px solid rgba(255,255,255,0.15)',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  userName: {
    fontWeight: 600,
    fontSize: '0.9rem',
  },
  userRole: {
    fontSize: '0.75rem',
    opacity: 0.75,
  },
  btnLogout: {
    marginTop: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    background: 'rgba(255,255,255,0.1)',
    border: 'none',
    color: '#fff',
    padding: '0.4rem 0.65rem',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.8rem',
  },
  main: {
    flex: 1,
    overflow: 'auto',
    background: '#fff',
  },
};
