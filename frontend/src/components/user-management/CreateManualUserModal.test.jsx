import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import UserManagement from '../UserManagement';
import { ToastProvider } from '../../context/ToastContext';
import {
  getPasswordRules,
  isPasswordStrong,
  generateStrongPassword,
  formatPhoneWithDdd,
  buildFullWhatsapp,
  parseWhatsapp,
} from './userFormUtils';

describe('userFormUtils', () => {
  it('validates password strength rules (12+ chars, upper, lower, number, special)', () => {
    expect(isPasswordStrong('curta1!A')).toBe(false);
    expect(isPasswordStrong('semmaiuscula123!')).toBe(false);
    expect(isPasswordStrong('SEMMINUSCULA123!')).toBe(false);
    expect(isPasswordStrong('SemNumeroAqui!!')).toBe(false);
    expect(isPasswordStrong('SemEspecial12345')).toBe(false);
    expect(isPasswordStrong('SenhaForte1234!')).toBe(true);
    expect(getPasswordRules('SenhaForte1234!').every((r) => r.valid)).toBe(true);
  });

  it('generates strong passwords that satisfy all rules', () => {
    for (let i = 0; i < 10; i += 1) {
      const pw = generateStrongPassword(14);
      expect(pw.length).toBeGreaterThanOrEqual(14);
      expect(isPasswordStrong(pw)).toBe(true);
    }
  });

  it('formats and parses WhatsApp with DDI and DDD correctly', () => {
    expect(formatPhoneWithDdd('11998887766', '+55')).toBe('(11) 99888-7766');
    expect(buildFullWhatsapp('+55', '11998887766')).toBe('+55 (11) 99888-7766');
    expect(buildFullWhatsapp('+55', '')).toBeNull();
    expect(parseWhatsapp('+55 (11) 99888-7766')).toEqual({
      ddi: '+55',
      phoneNumber: '(11) 99888-7766',
    });
    expect(parseWhatsapp('+351 912345678')).toEqual({
      ddi: '+351',
      phoneNumber: '912345678',
    });
  });
});

describe('CreateManualUserModal & WhatsApp in UserManagement', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'mock_token');
    vi.restoreAllMocks();
  });

  it('renders Criar Usuário Manualmente button to the left of Convidar Usuário and opens centered modal', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    render(
      <ToastProvider>
        <UserManagement currentUser={{ id: 1, role: 'superadmin' }} />
      </ToastProvider>
    );

    const manualBtn = await screen.findByTestId('open-manual-user-modal-btn');
    const inviteBtn = screen.getByTestId('open-invite-modal-btn');
    expect(manualBtn).toBeInTheDocument();
    expect(inviteBtn).toBeInTheDocument();

    // Verifica que o botão manual está antes (à esquerda) do botão Convidar Usuário no DOM
    expect(
      manualBtn.compareDocumentPosition(inviteBtn) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    fireEvent.click(manualBtn);
    expect(screen.getByTestId('create-manual-user-modal-content')).toBeInTheDocument();

    // Verifica que o formulário bloqueia autofill e abre 100% vazio
    expect(screen.getByTestId('manual-user-form')).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByTestId('manual-user-name-input')).toHaveValue('');
    expect(screen.getByTestId('manual-user-name-input')).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByTestId('manual-user-email-input')).toHaveValue('');
    expect(screen.getByTestId('manual-user-phone-input')).toHaveValue('');
    expect(screen.getByTestId('manual-user-password-input')).toHaveValue('');
    expect(screen.getByTestId('manual-user-password-input')).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByTestId('manual-user-password-confirm-input')).toHaveValue('');
    expect(screen.getByTestId('manual-user-password-confirm-input')).toHaveAttribute('autocomplete', 'new-password');

    // Clicar no backdrop NÃO deve fechar o modal
    fireEvent.click(screen.getByTestId('create-manual-user-modal-overlay'));
    expect(screen.getByTestId('create-manual-user-modal-content')).toBeInTheDocument();

    // Pressionar ESC fecha o modal
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('create-manual-user-modal-content')).not.toBeInTheDocument();
    });
  });

  it('creates a manual user with DDI + WhatsApp and generated strong password', async () => {
    let submittedPayload = null;
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/v1/auth/users/manual' && options?.method === 'POST') {
        submittedPayload = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          text: async () =>
            JSON.stringify({
              id: 10,
              name: submittedPayload.name,
              email: submittedPayload.email,
              whatsapp: submittedPayload.whatsapp,
              role: submittedPayload.role,
              is_active: true,
              created_at: new Date().toISOString(),
            }),
        });
      }
      return Promise.resolve({ ok: true, json: async () => [] });
    });

    render(
      <ToastProvider>
        <UserManagement currentUser={{ id: 1, role: 'superadmin' }} />
      </ToastProvider>
    );

    fireEvent.click(await screen.findByTestId('open-manual-user-modal-btn'));

    fireEvent.change(screen.getByTestId('manual-user-name-input'), {
      target: { value: 'Maria Costa' },
    });
    fireEvent.change(screen.getByTestId('manual-user-email-input'), {
      target: { value: 'maria@empresa.com' },
    });
    fireEvent.change(screen.getByTestId('manual-user-role-select'), {
      target: { value: 'admin' },
    });
    fireEvent.change(screen.getByTestId('manual-user-ddi-select'), {
      target: { value: '+55' },
    });
    fireEvent.change(screen.getByTestId('manual-user-phone-input'), {
      target: { value: '11987654321' },
    });

    // Gera senha forte automaticamente
    fireEvent.click(screen.getByTestId('generate-strong-password-btn'));
    const generatedPw = screen.getByTestId('manual-user-password-input').value;
    expect(isPasswordStrong(generatedPw)).toBe(true);
    expect(screen.getByTestId('manual-user-password-confirm-input').value).toBe(generatedPw);

    fireEvent.click(screen.getByTestId('submit-manual-user-btn'));

    await waitFor(() => {
      expect(submittedPayload).not.toBeNull();
    });

    expect(submittedPayload).toMatchObject({
      name: 'Maria Costa',
      email: 'maria@empresa.com',
      role: 'admin',
      whatsapp: '+55 (11) 98765-4321',
      password: generatedPw,
      password_confirm: generatedPw,
    });
  });

  it('displays WhatsApp in users table and allows editing WhatsApp', async () => {
    let patchedPayload = null;
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/v1/auth/users/2' && options?.method === 'PATCH') {
        patchedPayload = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          json: async () => ({
            id: 2,
            name: 'Joao Silva',
            email: 'joao@empresa.com',
            whatsapp: patchedPayload.whatsapp,
            role: patchedPayload.role,
            is_active: true,
            created_at: new Date().toISOString(),
          }),
        });
      }
      if (url.includes('/users')) {
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              id: 2,
              name: 'Joao Silva',
              email: 'joao@empresa.com',
              whatsapp: '+55 (11) 91111-2222',
              role: 'user',
              is_active: true,
              created_at: new Date().toISOString(),
            },
          ],
        });
      }
      return Promise.resolve({ ok: true, json: async () => [] });
    });

    render(
      <ToastProvider>
        <UserManagement currentUser={{ id: 1, role: 'superadmin' }} />
      </ToastProvider>
    );

    expect(await screen.findByTestId('user-whatsapp-2')).toHaveTextContent('+55 (11) 91111-2222');

    fireEvent.click(screen.getByTestId('edit-user-btn-2'));
    expect(screen.getByTestId('edit-user-phone-input').value).toBe('(11) 91111-2222');

    fireEvent.change(screen.getByTestId('edit-user-phone-input'), {
      target: { value: '21999998888' },
    });
    fireEvent.click(screen.getByTestId('save-role-btn'));

    await waitFor(() => {
      expect(patchedPayload).toEqual({
        role: 'user',
        whatsapp: '+55 (21) 99999-8888',
      });
    });
  });
});
