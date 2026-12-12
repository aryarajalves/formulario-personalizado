import React, { useState, useEffect } from 'react';
import {
  Activity,
  Database,
  Users,
  LogOut,
  Terminal,
  FileText,
  X,
  Server,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Settings,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';

export default function Sidebar({ activeTab = 'users', onSelectTab, user, onLogout, isOpen = false, onClose }) {
  const { branding } = useBranding();
  const isSuperAdmin = user?.role === 'superadmin';
  const isAdmin = user?.role === 'admin';
  const canAccessAdminSection = isSuperAdmin || isAdmin;
  const isServerSubTabActive =
    activeTab === 'infrastructure' ||
    activeTab === 'backup' ||
    activeTab === 'logs' ||
    activeTab === 'audit' ||
    activeTab === 'http-errors';
  const [serverGroupOpen, setServerGroupOpen] = useState(isServerSubTabActive);

  useEffect(() => {
    if (isServerSubTabActive) {
      setServerGroupOpen(true);
    }
  }, [isServerSubTabActive]);

  // Categorias de itens do menu
  const sections = [
    {
      title: 'APLICAÇÃO',
      items: [
        { id: 'forms', label: 'Formulários', icon: FileText },
        { id: 'help', label: 'Central de Ajuda', icon: BookOpen },
      ]
    },
    ...(canAccessAdminSection ? [
      {
        title: 'ADMINISTRAÇÃO',
        items: [
          { id: 'settings', label: 'Configurações', icon: Settings },
          ...(isSuperAdmin ? [
            { id: 'users', label: 'Gestão de Usuário', icon: Users },
            {
              id: 'server-logs',
              label: 'Servidor e Logs',
              icon: Server,
              children: [
                { id: 'infrastructure', label: 'Infraestrutura', icon: Activity },
                { id: 'logs', label: 'Gerenciamento de logs', icon: Terminal },
                { id: 'backup', label: 'Backup Automático', icon: Database },
                { id: 'audit', label: 'Auditoria de Plataforma', icon: ShieldCheck },
                { id: 'http-errors', label: 'Erros HTTP', icon: AlertCircle },
              ],
            },
          ] : []),
        ]
      }
    ] : [])
  ];

  const handleSelect = (id) => {
    if (onSelectTab) {
      onSelectTab(id);
    }
    if (onClose) {
      onClose();
    }
  };

  const userName = user?.name || 'Super Admin';
  const userEmail = user?.email || 'aryarajmarketing@gmail.com';
  const userInitial = userName.charAt(0).toUpperCase();

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-label="Menu Lateral">
      <div className="sidebar-top">
        {/* Logo header */}
        <div className="logo-container">
          {branding?.logo_url ? (
            <img
              src={branding.logo_url}
              alt={branding.app_name || 'Formulario'}
              className="logo-custom-img"
              data-testid="logo-icon"
            />
          ) : (
            <div className="logo-icon" data-testid="logo-icon">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          )}
          <span className="logo-text" data-testid="sidebar-brand-name">
            {branding?.app_name || 'Formulario'}
          </span>
          {onClose && (
            <button
              type="button"
              className="sidebar-close-mobile-btn"
              onClick={onClose}
              aria-label="Fechar menu"
              data-testid="sidebar-close-btn"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Navigation Buttons com Categorias */}
        <nav className="nav-menu">
          {sections.map((section) => (
            <div key={section.title} className="nav-category-section">
              <div className="nav-category-header" data-testid={`category-${section.title.toLowerCase()}`}>
                {section.title}
              </div>
              {section.items.map((item) => {
                const Icon = item.icon;
                if (item.children) {
                  const hasActiveChild = item.children.some((child) => child.id === activeTab);
                  return (
                    <div key={item.id} className="nav-group">
                      <button
                        type="button"
                        className={`nav-button nav-group-toggle ${hasActiveChild ? 'has-active-child' : ''}`}
                        onClick={() => setServerGroupOpen((prev) => !prev)}
                        aria-expanded={serverGroupOpen}
                        data-testid={`nav-group-${item.id}`}
                      >
                        <Icon className="nav-icon" />
                        <span className="nav-group-label">{item.label}</span>
                        {serverGroupOpen ? (
                          <ChevronDown size={16} className="nav-chevron" />
                        ) : (
                          <ChevronRight size={16} className="nav-chevron" />
                        )}
                      </button>

                      {serverGroupOpen && (
                        <div className="nav-submenu" data-testid={`nav-submenu-${item.id}`}>
                          {item.children.map((child) => {
                            const ChildIcon = child.icon;
                            const isChildActive = activeTab === child.id;
                            return (
                              <button
                                key={child.id}
                                type="button"
                                className={`nav-button nav-sub-button ${isChildActive ? 'active' : ''}`}
                                onClick={() => handleSelect(child.id)}
                                data-testid={`nav-item-${child.id}`}
                              >
                                <ChildIcon className="nav-icon" />
                                <span>{child.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-button ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelect(item.id)}
                    data-testid={`nav-item-${item.id}`}
                  >
                    <Icon className="nav-icon" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>


      {/* User profile footer with Logout */}
      <div className="sidebar-footer">
        <div className="user-profile">
          <div className="avatar" data-testid="user-avatar">{userInitial}</div>
          <div className="user-info">
            <span className="user-name">{userName}</span>
            <span className="user-email">{userEmail}</span>
          </div>
          {onLogout && (
            <button
              onClick={onLogout}
              className="logout-button"
              title="Sair"
              data-testid="logout-btn"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
