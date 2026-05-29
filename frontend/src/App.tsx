/**
 * Layout principal do CRM IMAP Atende.
 * Sidebar com navegação, rotas para conversas, chat, dashboard,
 * histórico e configurações.
 */
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { MessageSquare, Settings, LogOut, BarChart3, Archive, Shield } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import Login from './pages/Login';
import Conversas from './pages/Conversas';
import Chat from './pages/Chat';
import Dashboard from './pages/Dashboard';
import Historico from './pages/Historico';
import Configuracoes from './pages/Configuracoes';
import LGPD from './pages/LGPD';

function App() {
  const { user, atendente, carregando, login, logout } = useAuth();

  if (carregando) {
    return (
      <div style={estilos.loadingScreen}>
        <div style={estilos.loadingLogo}>
          <span style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '3px' }}>IMAP</span>
          <span style={{ fontSize: '0.9rem', opacity: 0.7 }}>Atende</span>
        </div>
        <span style={{ color: '#999', fontSize: '0.85rem' }}>Carregando...</span>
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
            <NavLink to="/" end style={({ isActive }) => linkStyle(isActive)}>
              <MessageSquare size={18} />
              Conversas
            </NavLink>
            <NavLink to="/dashboard" style={({ isActive }) => linkStyle(isActive)}>
              <BarChart3 size={18} />
              Dashboard
            </NavLink>
            <NavLink to="/historico" style={({ isActive }) => linkStyle(isActive)}>
              <Archive size={18} />
              Histórico
            </NavLink>
            <NavLink to="/lgpd" style={({ isActive }) => linkStyle(isActive)}>
              <Shield size={18} />
              LGPD
            </NavLink>
            {atendente.eh_recepcao && (
              <NavLink to="/configuracoes" style={({ isActive }) => linkStyle(isActive)}>
                <Settings size={18} />
                Regras
              </NavLink>
            )}
          </div>

          <div style={estilos.userInfo}>
            <div style={estilos.userAvatar}>
              {atendente.nome.charAt(0).toUpperCase()}
            </div>
            <div style={estilos.userTexts}>
              <span style={estilos.userName}>{atendente.nome}</span>
              <span style={estilos.userRole}>{atendente.setor_nome}</span>
            </div>
            <button onClick={logout} style={estilos.btnLogout} title="Sair">
              <LogOut size={16} />
            </button>
          </div>
        </nav>

        {/* Conteúdo */}
        <main style={estilos.main}>
          <Routes>
            <Route
              path="/"
              element={<Conversas setorId={atendente.setor_id} ehRecepcao={atendente.eh_recepcao} />}
            />
            <Route
              path="/chat/:conversaId"
              element={<Chat atendenteId={atendente.id} />}
            />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/lgpd" element={<LGPD />} />
            <Route
              path="/historico"
              element={<Historico setorId={atendente.setor_id} ehRecepcao={atendente.eh_recepcao} />}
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

function linkStyle(isActive: boolean): React.CSSProperties {
  return {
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
    background: isActive ? 'rgba(255,255,255,0.18)' : 'transparent',
  };
}

export default App;

const estilos: Record<string, React.CSSProperties> = {
  loadingScreen: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    gap: '12px',
    background: '#f0f2f5',
  },
  loadingLogo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    color: '#1a7f37',
  },
  layout: {
    display: 'flex',
    height: '100vh',
    overflow: 'hidden',
  },
  sidebar: {
    width: '220px',
    background: 'linear-gradient(180deg, #1a7f37 0%, #15683c 100%)',
    color: '#fff',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
  },
  logo: {
    padding: '1.25rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    borderBottom: '1px solid rgba(255,255,255,0.12)',
  },
  logoTexto: {
    fontSize: '1.4rem',
    fontWeight: 800,
    letterSpacing: '2px',
  },
  logoSub: {
    fontSize: '0.8rem',
    opacity: 0.75,
    marginTop: '-2px',
  },
  navLinks: {
    flex: 1,
    padding: '0.75rem 0.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  userInfo: {
    padding: '0.75rem',
    borderTop: '1px solid rgba(255,255,255,0.12)',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  userAvatar: {
    width: '34px',
    height: '34px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.85rem',
    fontWeight: 700,
    flexShrink: 0,
  },
  userTexts: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  userName: {
    fontWeight: 600,
    fontSize: '0.85rem',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  userRole: {
    fontSize: '0.7rem',
    opacity: 0.7,
  },
  btnLogout: {
    display: 'flex',
    alignItems: 'center',
    background: 'rgba(255,255,255,0.1)',
    border: 'none',
    color: '#fff',
    padding: '6px',
    borderRadius: '6px',
    cursor: 'pointer',
    flexShrink: 0,
  },
  main: {
    flex: 1,
    overflow: 'auto',
    background: '#fff',
  },
};
