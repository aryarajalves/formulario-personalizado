import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HelpCenterPage } from './index';
import { BrandingProvider } from '../../context/BrandingContext';

describe('HelpCenterPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('filters documentation by user role (user vs admin vs superadmin)', () => {
    // Usuário comum vê guias de Aplicação + FAQ, mas NÃO vê White Label nem Servidor/MCP
    const { unmount } = render(<HelpCenterPage currentUser={{ role: 'user' }} />);
    expect(screen.getByTestId('help-article-nav-overview')).toBeInTheDocument();
    expect(screen.getByTestId('help-article-nav-faq-common')).toBeInTheDocument();
    expect(screen.queryByTestId('help-article-nav-white-label')).not.toBeInTheDocument();
    expect(screen.queryByTestId('help-article-nav-mcp-tokens')).not.toBeInTheDocument();
    expect(screen.queryByTestId('help-article-nav-infrastructure-monitor')).not.toBeInTheDocument();
    unmount();

    // Admin vê White Label, mas NÃO vê MCP nem Servidor
    const adminRender = render(<HelpCenterPage currentUser={{ role: 'admin' }} />);
    expect(screen.getByTestId('help-article-nav-white-label')).toBeInTheDocument();
    expect(screen.queryByTestId('help-article-nav-mcp-tokens')).not.toBeInTheDocument();
    adminRender.unmount();

    // Super Admin vê toda a documentação
    render(<HelpCenterPage currentUser={{ role: 'superadmin' }} />);
    expect(screen.getByTestId('help-article-nav-white-label')).toBeInTheDocument();
    expect(screen.getByTestId('help-article-nav-mcp-tokens')).toBeInTheDocument();
    expect(screen.getByTestId('help-article-nav-infrastructure-monitor')).toBeInTheDocument();
  });

  it('searches ignoring accents, navigates next/prev and applies White Label app_name', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        app_name: 'MinhaMarca Forms',
        logo_url: null,
        login_image_url: null,
      }),
    });

    render(
      <BrandingProvider>
        <HelpCenterPage currentUser={{ role: 'superadmin' }} />
      </BrandingProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('help-article-title')).toHaveTextContent('Visão Geral do MinhaMarca Forms');
    });

    const searchInput = screen.getByTestId('help-search-input');
    expect(searchInput).toHaveAttribute('autocomplete', 'off');

    // Busca sem acento por "logica" deve encontrar o artigo de Lógica Condicional
    fireEvent.change(searchInput, { target: { value: 'logica' } });
    expect(screen.getByTestId('help-article-nav-branching-logic')).toBeInTheDocument();
    expect(screen.queryByTestId('help-article-nav-mcp-tokens')).not.toBeInTheDocument();

    // Limpa busca e testa botão Próximo guia + scroll ao topo e container rolável do índice
    const scrollToMock = vi.fn();
    window.scrollTo = scrollToMock;

    fireEvent.click(screen.getByTestId('help-clear-search-btn'));
    expect(screen.getByTestId('help-toc-scroll')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('help-next-article-btn'));
    expect(screen.getByTestId('help-article-title')).toHaveTextContent(
      'Criando, Importando e Publicando seu Primeiro Formulário'
    );
    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    expect(screen.getByTestId('help-prev-article-btn')).toBeInTheDocument();
  });
});
