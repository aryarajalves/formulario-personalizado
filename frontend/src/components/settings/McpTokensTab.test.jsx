import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SettingsPage } from './index';
import { BrandingProvider } from '../../context/BrandingContext';
import { ToastProvider } from '../../context/ToastContext';

const mockMcpInfo = {
  mcp_url: 'https://form.example.com/mcp',
  header_key: 'Authorization',
  header_value_example: 'Bearer <seu token form_...>',
  public_app_url_configured: false,
  public_app_url: null,
  tools_catalog: [
    {
      name: 'create_invite_link',
      label: 'Gerar Link de Convite',
      description: 'Gera um link de convite.',
      group: 'users',
      group_label: 'Gestão de Usuários & Convites',
    },
    {
      name: 'list_forms',
      label: 'Listar Formulários',
      description: 'Lista formulários.',
      group: 'forms',
      group_label: 'Formulários',
    },
  ],
};

describe('SettingsPage & McpTokensTab', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'mock_token');
    vi.restoreAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('shows MCP & Tokens and White Label tabs for Super Admin and copies connection info', async () => {
    global.fetch = vi.fn().mockImplementation((url) => {
      if (url === '/api/v1/mcp-tokens/info') {
        return Promise.resolve({ ok: true, text: async () => JSON.stringify(mockMcpInfo) });
      }
      if (url === '/api/v1/mcp-tokens') {
        return Promise.resolve({ ok: true, text: async () => JSON.stringify([]) });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ app_name: 'Formulario', logo_url: null, login_image_url: null }),
      });
    });

    render(
      <ToastProvider>
        <BrandingProvider>
          <SettingsPage currentUser={{ id: 1, role: 'superadmin' }} />
        </BrandingProvider>
      </ToastProvider>
    );

    expect(await screen.findByTestId('mcp-server-url-input')).toHaveValue('https://form.example.com/mcp');
    expect(screen.getByTestId('mcp-header-key-input')).toHaveValue('Authorization');
    expect(screen.getByTestId('mcp-public-url-warning')).toBeInTheDocument();
    expect(screen.getByTestId('settings-tab-mcp')).toBeInTheDocument();
    expect(screen.getByTestId('settings-tab-whitelabel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('copy-mcp-url-btn'));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('https://form.example.com/mcp');
    });
  });

  it('creates a scoped MCP token and shows plain token once', async () => {
    let createdPayload = null;
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/v1/mcp-tokens/info') {
        return Promise.resolve({ ok: true, text: async () => JSON.stringify(mockMcpInfo) });
      }
      if (url === '/api/v1/mcp-tokens' && options?.method === 'POST') {
        createdPayload = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          text: async () =>
            JSON.stringify({
              id: 7,
              name: createdPayload.name,
              token_prefix: 'form_abcdef12...',
              scopes: createdPayload.scopes,
              expires_at: null,
              last_used_at: null,
              is_active: true,
              created_at: new Date().toISOString(),
              plain_token: 'form_abcdef1234567890secret',
            }),
        });
      }
      if (url === '/api/v1/mcp-tokens') {
        return Promise.resolve({ ok: true, text: async () => JSON.stringify([]) });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ app_name: 'Formulario', logo_url: null, login_image_url: null }),
      });
    });

    render(
      <ToastProvider>
        <BrandingProvider>
          <SettingsPage currentUser={{ id: 1, role: 'superadmin' }} />
        </BrandingProvider>
      </ToastProvider>
    );

    await screen.findByTestId('open-create-mcp-token-btn');
    fireEvent.click(screen.getByTestId('open-create-mcp-token-btn'));

    expect(screen.getByTestId('mcp-token-form')).toHaveAttribute('autocomplete', 'off');
    fireEvent.change(screen.getByTestId('mcp-token-name-input'), {
      target: { value: 'Bot Convites' },
    });
    fireEvent.click(screen.getByTestId('mcp-scope-create_invite_link'));
    fireEvent.click(screen.getByTestId('submit-create-mcp-token-btn'));

    expect(await screen.findByTestId('mcp-plain-token-input')).toHaveValue('form_abcdef1234567890secret');
    expect(createdPayload).toMatchObject({
      name: 'Bot Convites',
      scopes: ['create_invite_link'],
    });
  });

  it('hides MCP & Tokens tab for regular Admin and shows White Label directly', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ app_name: 'Formulario', logo_url: null, login_image_url: null }),
    });

    render(
      <ToastProvider>
        <BrandingProvider>
          <SettingsPage currentUser={{ id: 2, role: 'admin' }} />
        </BrandingProvider>
      </ToastProvider>
    );

    expect(await screen.findByTestId('white-label-settings-page')).toBeInTheDocument();
    expect(screen.queryByTestId('settings-tab-mcp')).not.toBeInTheDocument();
  });
});
