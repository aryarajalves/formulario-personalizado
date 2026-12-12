import { useState, useEffect } from 'react';
import { Menu } from 'lucide-react';
import './App.css';
import Sidebar from './components/Sidebar';
import Login from './components/Login';
import UserManagement from './components/UserManagement';
import AutomatedBackup from './components/AutomatedBackup';
import LogManagement from './components/LogManagement';
import { InfrastructureDashboard } from './components/infrastructure';
import { SystemAuditDashboard } from './components/system-audit';
import { HttpErrorsDashboard } from './components/http-errors';
import { SettingsPage } from './components/settings';
import { HelpCenterPage } from './components/help-center';
import Register from './components/Register';
import ResetPassword from './components/ResetPassword';
import LogoutConfirmModal from './components/LogoutConfirmModal';
import FormsManagement from './components/forms/FormsManagement';
import PublicFormRespondent from './components/forms/PublicFormRespondent';
import { useToast } from './context/ToastContext';
import { useBranding } from './context/BrandingContext';
import { AUTH_EXPIRED_EVENT } from './services/authInterceptor';

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isEditingForm, setIsEditingForm] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('active_tab') || 'users';
  });
  const [pathname, setPathname] = useState(window.location.pathname);
  const { addToast } = useToast();
  const { branding } = useBranding();

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    localStorage.setItem('active_tab', tabId);
  };

  useEffect(() => {
    // Check local storage for existing session
    const savedToken = localStorage.getItem('auth_token');
    const savedUser = localStorage.getItem('auth_user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        // ignore error
      }
    }

    // Ouvinte para logout automático quando o token expirar
    const handleExpired = () => {
      setUser(null);
      setToken(null);
      setShowLogoutModal(false);
      addToast('Sua sessão expirou. Por favor, faça login novamente.', 'error');
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    };
  }, [addToast]);

  const handleLoginSuccess = (loggedInUser, userToken) => {
    setUser(loggedInUser);
    setToken(userToken);
  };

  const handlePromptLogout = () => {
    setShowLogoutModal(true);
  };

  const handleConfirmLogout = () => {
    setShowLogoutModal(false);
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('active_tab');
    localStorage.removeItem('active_subtab_usermanagement');
    setUser(null);
    setToken(null);
  };

  // Se o caminho for de redefinição de senha (/reset-password)
  const isResetPasswordPage = pathname.includes('/reset-password');
  if (isResetPasswordPage) {
    return (
      <ResetPassword
        onResetSuccess={() => {
          window.location.href = '/';
        }}
      />
    );
  }

  // Se o caminho for de resposta pública a um formulário (/form/:slug)
  if (pathname.startsWith('/form/')) {
    const slug = pathname.replace('/form/', '').split('/')[0];
    return <PublicFormRespondent slug={slug} />;
  }

  // Se o caminho for de cadastro via convite (/register ou ?token=...)
  const isRegisterPage = pathname.includes('/register') || (window.location.search.includes('token=') && !isResetPasswordPage);

  if (isRegisterPage) {
    return (
      <Register
        onRegisterSuccess={() => {
          window.location.href = '/';
        }}
      />
    );
  }

  // Se o usuário não está autenticado, exibe a tela de Login
  if (!user || !token) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  // Se autenticado, exibe a tela inicial com a Sidebar e as funcionalidades
  const isSuperAdmin = user?.role === 'superadmin';
  const isAdmin = user?.role === 'admin';
  const canManageSettings = isSuperAdmin || isAdmin;

  return (
    <div className="app-container">
      {/* Backdrop overlay para fechar a gaveta no celular */}
      {isMobileMenuOpen && !isEditingForm && (
        <div
          className="sidebar-backdrop"
          onClick={() => setIsMobileMenuOpen(false)}
          data-testid="sidebar-backdrop"
        />
      )}

      {!isEditingForm && (
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tabId) => {
            handleSelectTab(tabId);
            setIsMobileMenuOpen(false);
          }}
          user={user}
          onLogout={handlePromptLogout}
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
        />
      )}
      <main className="main-content" aria-label="Conteúdo Principal">
        {/* Barra de cabeçalho mobile visível apenas em telas pequenas */}
        {!isEditingForm && (
          <header className="mobile-header" data-testid="mobile-header">
            <button
              type="button"
              className="mobile-hamburger-btn"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label="Abrir menu"
              data-testid="mobile-hamburger-btn"
            >
              <Menu size={22} />
            </button>
            <div className="mobile-header-brand">
              {branding?.logo_url ? (
                <img
                  src={branding.logo_url}
                  alt={branding.app_name || 'Formulario'}
                  style={{ width: 24, height: 24, borderRadius: 6, objectFit: 'contain' }}
                />
              ) : (
                <div className="mobile-logo-icon">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              )}
              <span className="mobile-brand-title">{branding?.app_name || 'Formulario'}</span>
            </div>
            <div className="mobile-user-badge" data-testid="mobile-user-badge">
              {(user?.name || 'U').charAt(0).toUpperCase()}
            </div>
          </header>
        )}
        {activeTab === 'forms' && (
          <FormsManagement 
            currentUser={user} 
            onEditStateChange={setIsEditingForm}
          />
        )}
        {activeTab === 'help' && <HelpCenterPage currentUser={user} />}
        {canManageSettings && activeTab === 'settings' && <SettingsPage currentUser={user} />}
        {isSuperAdmin && (
          <>
            {activeTab === 'users' && <UserManagement currentUser={user} />}
            {activeTab === 'infrastructure' && <InfrastructureDashboard currentUser={user} />}
            {activeTab === 'backup' && <AutomatedBackup currentUser={user} />}
            {activeTab === 'logs' && <LogManagement currentUser={user} />}
            {activeTab === 'audit' && (
              <SystemAuditDashboard onNavigateToForms={() => handleSelectTab('forms')} />
            )}
            {activeTab === 'http-errors' && <HttpErrorsDashboard />}
          </>
        )}
        {!isSuperAdmin && activeTab !== 'forms' && activeTab !== 'help' && !(canManageSettings && activeTab === 'settings') && (
          <div className="restricted-access-container user-welcome-container" data-testid="restricted-access-screen">
            <div className="restricted-card user-welcome-card">
              <div className="user-welcome-icon-box">
                <div className="welcome-avatar-badge" data-testid="welcome-avatar-badge">
                  {(user?.name || 'U').charAt(0).toUpperCase()}
                </div>
              </div>
              <h2>Olá, {user?.name || 'Usuário'}!</h2>
              <p className="welcome-subtext">
                Bem-vindo ao <strong>Projeto Base</strong>. Sua conta está ativa e pronta para uso.
              </p>

              <div className="welcome-info-grid">
                <div className="welcome-info-item">
                  <span className="info-item-label">E-mail</span>
                  <span className="info-item-value">{user?.email || '—'}</span>
                </div>
                <div className="welcome-info-item">
                  <span className="info-item-label">Status</span>
                  <span className="info-item-badge status-active">
                    <span className="status-dot"></span> Ativo
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <LogoutConfirmModal
        isOpen={showLogoutModal}
        onConfirm={handleConfirmLogout}
        onClose={() => setShowLogoutModal(false)}
      />
    </div>
  );
}

export default App;
