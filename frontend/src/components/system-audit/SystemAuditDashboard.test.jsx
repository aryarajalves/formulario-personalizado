import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SystemAuditDashboard } from './index';
import AuditProgressModal from './AuditProgressModal';
import { formatBrtDateTime } from './AuditHistorySection';
import { isSafeButtonToClick } from './uiAuditRunner';
import { ToastProvider } from '../../context/ToastContext';

const sampleAudit = {
  id: 42,
  trigger_type: 'manual',
  status: 'warning',
  duration_ms: 1250,
  error_count: 0,
  warning_count: 1,
  avg_db_query_ms: 4.5,
  max_db_query_ms: 12.2,
  total_sql_queries: 6,
  created_at: new Date().toISOString(),
  issues_json: [
    {
      severity: 'warning',
      category: 'Integração',
      section: 'E-mail (Brevo)',
      message: 'BREVO_API_KEY não configurada.',
      recommendation: 'Configure BREVO_API_KEY no backend/.env.',
    },
  ],
  perf_metrics_json: {
    modules: [{ module: 'Formulários', duration_ms: 4.5, queries: 1, records: 2, speed: 'fast' }],
    integrations: [{ name: 'Banco de Dados (POSTGRESQL)', status: 'ok', detail: 'OK em 2ms' }],
    checklist: [],
    ui_audit: {
      duration_ms: 820,
      total_sections: 2,
      total_buttons_tested: 5,
      sections: [
        { id: 'nav-item-forms', label: 'Formulários', status: 'ok', buttons_tested: 3, duration_ms: 410, errors: [] },
        { id: 'nav-item-users', label: 'Gestão de Usuário', status: 'ok', buttons_tested: 2, duration_ms: 410, errors: [] },
      ],
    },
  },
};

describe('isSafeButtonToClick', () => {
  it('blocks destructive, mutation, submit, disabled and ignored buttons', () => {
    const makeBtn = (text, attrs = {}) => {
      const btn = document.createElement('button');
      btn.textContent = text;
      Object.entries(attrs).forEach(([k, v]) => {
        if (k === 'disabled') btn.disabled = v;
        else btn.setAttribute(k, v);
      });
      return btn;
    };

    expect(isSafeButtonToClick(makeBtn('Excluir Usuário'))).toBe(false);
    expect(isSafeButtonToClick(makeBtn('Salvar Configurações'))).toBe(false);
    expect(isSafeButtonToClick(makeBtn('Fazer Backup Agora'))).toBe(false);
    expect(isSafeButtonToClick(makeBtn('Testar Webhook'))).toBe(false);
    expect(isSafeButtonToClick(makeBtn('Aba Normal', { type: 'submit' }))).toBe(false);
    expect(isSafeButtonToClick(makeBtn('Aba Normal', { disabled: true }))).toBe(false);
    expect(isSafeButtonToClick(makeBtn('Voltar', { 'data-audit-ignore': 'true' }))).toBe(false);
    expect(isSafeButtonToClick(makeBtn('Conexões & Banco (PostgreSQL)', { type: 'button' }))).toBe(true);
    expect(isSafeButtonToClick(makeBtn('Backups no S3', { type: 'button', class: 'sub-tab-btn' }))).toBe(true);
    expect(isSafeButtonToClick(makeBtn('Importar Backup Externo', { type: 'button', class: 'sub-tab-btn' }))).toBe(true);
  });
});

describe('AuditProgressModal', () => {
  it('renders centered modal with live stopwatch and does not close on backdrop click', () => {
    render(
      <AuditProgressModal
        isOpen={true}
        stage={2}
        stageLabel="Varrendo telas..."
        progressPercent={55}
        testedSections={[
          { id: 'nav-item-forms', label: 'Formulários', status: 'ok', buttons_tested: 3, duration_ms: 210 },
        ]}
      />
    );

    expect(screen.getByTestId('audit-progress-modal-content')).toBeInTheDocument();
    expect(screen.getByTestId('audit-stopwatch')).toHaveTextContent(/\d{2}:\d{2}\.\d/);
    expect(screen.getByTestId('audit-live-sections-list')).toHaveTextContent('Formulários');

    // Clicar no overlay não fecha
    fireEvent.click(screen.getByTestId('audit-progress-modal-overlay'));
    expect(screen.getByTestId('audit-progress-modal-content')).toBeInTheDocument();
  });
});

describe('formatBrtDateTime', () => {
  it('converts naive UTC timestamps from PostgreSQL to America/Sao_Paulo (UTC-3)', () => {
    const formatted = formatBrtDateTime('2026-12-11T18:45:58.123456');
    expect(formatted).toContain('11/12/2026');
    expect(formatted).toContain('15:45:58');
  });
});

describe('SystemAuditDashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'mock_token');
    vi.restoreAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('loads audit history, copies UI report and issues, and confirms deletion via popup', async () => {
    let deletedId = null;
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url.includes('/system-audit/history/42') && options?.method === 'DELETE') {
        deletedId = 42;
        return Promise.resolve({
          ok: true,
          text: async () => JSON.stringify({ message: 'Registro excluído' }),
        });
      }
      return Promise.resolve({
        ok: true,
        text: async () =>
          JSON.stringify({
            items: deletedId ? [] : [sampleAudit],
            total: deletedId ? 0 : 1,
            page: 1,
            limit: 10,
            total_pages: 1,
          }),
      });
    });

    render(
      <ToastProvider>
        <SystemAuditDashboard />
      </ToastProvider>
    );

    expect(await screen.findByTestId('ui-audit-results-section')).toBeInTheDocument();

    // Copiar relatório
    fireEvent.click(screen.getByTestId('copy-ui-audit-report-btn'));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });

    // Copiar problemas
    fireEvent.click(screen.getByTestId('copy-audit-issues-btn'));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(2);
    });

    // Excluir registro via popup centralizado
    fireEvent.click(screen.getByTestId('delete-audit-btn-42'));
    expect(screen.getByTestId('audit-delete-modal-content')).toBeInTheDocument();

    // Clicar no backdrop não fecha
    fireEvent.click(screen.getByTestId('audit-delete-modal-overlay'));
    expect(screen.getByTestId('audit-delete-modal-content')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('audit-delete-confirm-btn'));
    await waitFor(() => {
      expect(deletedId).toBe(42);
    });
  });
});
