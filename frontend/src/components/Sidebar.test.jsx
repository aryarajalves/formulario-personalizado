import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Sidebar from './Sidebar';

describe('Sidebar Component', () => {
  it('renders "Formulario" title and logo', () => {
    render(<Sidebar />);
    expect(screen.getByText('Formulario')).toBeInTheDocument();
    expect(screen.getByTestId('logo-icon')).toBeInTheDocument();
  });

  it('renders categories "APLICAÇÃO" and "ADMINISTRAÇÃO" appropriately with Servidor e Logs group', () => {
    // Superadmin vê ambas as categorias e o botão expansível "Servidor e Logs"
    const superAdminUser = { name: 'Super Admin', email: 'admin@test.com', role: 'superadmin' };
    const { unmount } = render(<Sidebar user={superAdminUser} activeTab="users" />);
    expect(screen.getByText('APLICAÇÃO')).toBeInTheDocument();
    expect(screen.getByText('ADMINISTRAÇÃO')).toBeInTheDocument();
    expect(screen.getByText('Formulários')).toBeInTheDocument();
    expect(screen.getByText('Central de Ajuda')).toBeInTheDocument();
    expect(screen.getByText('Configurações')).toBeInTheDocument();
    expect(screen.getByText('Gestão de Usuário')).toBeInTheDocument();
    expect(screen.getByText('Servidor e Logs')).toBeInTheDocument();

    // Configurações deve aparecer acima de Gestão de Usuário
    const settingsBtn = screen.getByTestId('nav-item-settings');
    const usersBtn = screen.getByTestId('nav-item-users');
    expect(
      settingsBtn.compareDocumentPosition(usersBtn) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    // Inicialmente recolhido quando activeTab é 'users'
    expect(screen.queryByText('Infraestrutura')).not.toBeInTheDocument();
    expect(screen.queryByText('Backup Automático')).not.toBeInTheDocument();
    expect(screen.queryByText('Gerenciamento de logs')).not.toBeInTheDocument();

    // Ao clicar em "Servidor e Logs", expande e mostra os quatro subitens
    fireEvent.click(screen.getByTestId('nav-group-server-logs'));
    expect(screen.getByTestId('nav-submenu-server-logs')).toBeInTheDocument();
    expect(screen.getByText('Infraestrutura')).toBeInTheDocument();
    expect(screen.getByText('Gerenciamento de logs')).toBeInTheDocument();
    expect(screen.getByText('Backup Automático')).toBeInTheDocument();
    expect(screen.getByText('Auditoria de Plataforma')).toBeInTheDocument();
    expect(screen.getByText('Erros HTTP')).toBeInTheDocument();
    unmount();

    // Usuário comum vê APLICAÇÃO mas NÃO vê ADMINISTRAÇÃO nem Servidor e Logs
    const regularUser = { name: 'Comum', email: 'comum@test.com', role: 'user' };
    render(<Sidebar user={regularUser} />);
    expect(screen.getByText('APLICAÇÃO')).toBeInTheDocument();
    expect(screen.queryByText('ADMINISTRAÇÃO')).not.toBeInTheDocument();
    expect(screen.getByText('Formulários')).toBeInTheDocument();
    expect(screen.getByText('Central de Ajuda')).toBeInTheDocument();
    expect(screen.queryByText('Servidor e Logs')).not.toBeInTheDocument();
    expect(screen.queryByText('Backup Automático')).not.toBeInTheDocument();
    expect(screen.queryByText('Gerenciamento de logs')).not.toBeInTheDocument();
    expect(screen.queryByText('Gestão de Usuário')).not.toBeInTheDocument();
  });


  it('renders user profile details and logout button', () => {
    const handleLogout = vi.fn();
    const user = { name: 'Super Admin', email: 'aryarajmarketing@gmail.com', role: 'superadmin' };
    render(<Sidebar user={user} onLogout={handleLogout} />);

    expect(screen.getByText('Super Admin')).toBeInTheDocument();
    expect(screen.getByText('aryarajmarketing@gmail.com')).toBeInTheDocument();
    expect(screen.getByTestId('user-avatar')).toHaveTextContent('S');

    const logoutBtn = screen.getByTestId('logout-btn');
    fireEvent.click(logoutBtn);
    expect(handleLogout).toHaveBeenCalled();
  });

  it('allows expanding Servidor e Logs and selecting Backup Automático and Gerenciamento de logs', () => {
    const onSelectTabMock = vi.fn();
    const superAdminUser = { name: 'Super Admin', email: 'admin@test.com', role: 'superadmin' };
    render(<Sidebar user={superAdminUser} activeTab="users" onSelectTab={onSelectTabMock} />);

    fireEvent.click(screen.getByTestId('nav-group-server-logs'));

    const infraBtn = screen.getByTestId('nav-item-infrastructure');
    fireEvent.click(infraBtn);
    expect(onSelectTabMock).toHaveBeenCalledWith('infrastructure');

    const logsBtn = screen.getByTestId('nav-item-logs');
    fireEvent.click(logsBtn);
    expect(onSelectTabMock).toHaveBeenCalledWith('logs');

    const backupBtn = screen.getByTestId('nav-item-backup');
    fireEvent.click(backupBtn);
    expect(onSelectTabMock).toHaveBeenCalledWith('backup');

    const auditBtn = screen.getByTestId('nav-item-audit');
    fireEvent.click(auditBtn);
    expect(onSelectTabMock).toHaveBeenCalledWith('audit');

    const httpErrorsBtn = screen.getByTestId('nav-item-http-errors');
    fireEvent.click(httpErrorsBtn);
    expect(onSelectTabMock).toHaveBeenCalledWith('http-errors');
  });

  it('automatically opens Servidor e Logs submenu when activeTab is logs or backup', () => {
    const superAdminUser = { name: 'Super Admin', email: 'admin@test.com', role: 'superadmin' };
    render(<Sidebar user={superAdminUser} activeTab="logs" />);

    expect(screen.getByTestId('nav-submenu-server-logs')).toBeInTheDocument();
    expect(screen.getByTestId('nav-item-logs')).toHaveClass('active');
    expect(screen.getByTestId('nav-group-server-logs')).toHaveClass('has-active-child');
  });

  it('renders close button on mobile and applies "open" class when isOpen is true', () => {
    const onCloseMock = vi.fn();
    const { container } = render(
      <Sidebar isOpen={true} onClose={onCloseMock} />
    );

    const aside = container.querySelector('aside.sidebar');
    expect(aside).toHaveClass('open');

    const closeBtn = screen.getByTestId('sidebar-close-btn');
    expect(closeBtn).toBeInTheDocument();

    fireEvent.click(closeBtn);
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when a navigation item is clicked', () => {
    const onSelectTabMock = vi.fn();
    const onCloseMock = vi.fn();
    render(
      <Sidebar
        isOpen={true}
        onSelectTab={onSelectTabMock}
        onClose={onCloseMock}
      />
    );

    const formsBtn = screen.getByTestId('nav-item-forms');
    fireEvent.click(formsBtn);

    expect(onSelectTabMock).toHaveBeenCalledWith('forms');
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });
});

