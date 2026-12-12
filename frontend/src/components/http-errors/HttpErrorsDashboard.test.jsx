import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HttpErrorsDashboard } from './index';
import { formatHttpErrorBrt } from './HttpErrorsDashboard';
import { ToastProvider } from '../../context/ToastContext';

const mockHttpErrorsResponse = {
  summary: { total: 2, count_5xx: 1, count_429: 0, count_4xx: 1 },
  items: [
    {
      id: 10,
      method: 'POST',
      path: '/api/v1/branding/upload-logo',
      status_code: 400,
      detail: 'Formato não permitido.',
      client_ip: '127.0.0.1',
      duration_ms: 4.7,
      created_at: '2026-12-11T20:02:41.000000',
    },
    {
      id: 11,
      method: 'GET',
      path: '/api/v1/forms/999',
      status_code: 500,
      detail: 'Erro interno do servidor.',
      client_ip: '10.0.0.5',
      duration_ms: 12.4,
      created_at: '2026-12-11T20:03:00.000000',
    },
  ],
  total: 2,
  page: 1,
  limit: 20,
  total_pages: 1,
};

describe('formatHttpErrorBrt', () => {
  it('converts naive UTC timestamp to America/Sao_Paulo (UTC-3)', () => {
    const formatted = formatHttpErrorBrt('2026-12-11T20:02:41');
    expect(formatted).toContain('11/12/2026');
    expect(formatted).toContain('17:02:41');
  });
});

describe('HttpErrorsDashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'mock_token');
    vi.restoreAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('renders summary cards, table rows, copies errors and confirms clear-all via popup', async () => {
    let cleared = false;
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/v1/http-errors' && options?.method === 'DELETE') {
        cleared = true;
        return Promise.resolve({
          ok: true,
          text: async () => JSON.stringify({ message: 'Limpo', deleted_count: 2 }),
        });
      }
      return Promise.resolve({
        ok: true,
        text: async () =>
          JSON.stringify(
            cleared
              ? {
                  summary: { total: 0, count_5xx: 0, count_429: 0, count_4xx: 0 },
                  items: [],
                  total: 0,
                  page: 1,
                  limit: 20,
                  total_pages: 1,
                }
              : mockHttpErrorsResponse
          ),
      });
    });

    render(
      <ToastProvider>
        <HttpErrorsDashboard />
      </ToastProvider>
    );

    expect(await screen.findByTestId('http-error-row-10')).toBeInTheDocument();
    expect(screen.getByTestId('http-stat-total')).toHaveTextContent('2');
    expect(screen.getByTestId('http-stat-5xx')).toHaveTextContent('1');
    expect(screen.getByTestId('http-errors-search-input')).toHaveAttribute('autocomplete', 'off');

    // Copiar erros
    fireEvent.click(screen.getByTestId('copy-http-errors-btn'));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });

    // Limpar erros abre popup que não fecha ao clicar fora
    fireEvent.click(screen.getByTestId('clear-http-errors-btn'));
    expect(screen.getByTestId('http-error-delete-modal-content')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('http-error-delete-modal-overlay'));
    expect(screen.getByTestId('http-error-delete-modal-content')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('http-error-delete-confirm-btn'));
    await waitFor(() => {
      expect(cleared).toBe(true);
    });
  });
});
