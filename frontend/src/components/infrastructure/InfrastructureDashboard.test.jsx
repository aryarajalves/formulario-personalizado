import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InfrastructureDashboard } from './index';
import { ToastProvider } from '../../context/ToastContext';

const mockMetrics = {
  collected_at_brt: '11/12/2026 14:15:00',
  ram: {
    used_gb: 2.73,
    total_gb: 11.54,
    free_gb: 8.8,
    percent: 23.7,
    api_container_mb: 135.3,
    status: 'Saudável',
  },
  cpu: {
    percent: 3.8,
    vcpus: 16,
    status: 'Normal',
  },
  peaks: {
    peak_date: '2026-12-11',
    max_ram_percent: 24.4,
    max_ram_used_gb: 2.82,
    max_ram_at: '11/12/2026 14:12:55',
    max_cpu_percent: 20.5,
    max_cpu_at: '11/12/2026 14:16:09',
    max_pool_used: 1,
    max_pool_capacity: 50,
    max_pool_percent: 2.0,
    max_pool_at: '11/12/2026 14:12:55',
  },
  database: {
    in_use: 1,
    standby: 0,
    open_in_project: 1,
    max_capacity: 50,
    percent: 2.0,
    status: 'Saudável',
    uvicorn_workers: 1,
    pool_base_per_worker: 20,
    overflow_per_worker: 30,
    global_total_connections: 6,
    global_active_queries: 1,
    global_idle_connections: 5,
    database_name: 'formulariodb',
    database_size_mb: 9.4,
    cluster_size_mb: 17.0,
  },
  alerts: {
    pool_alert_enabled: true,
    pool_alert_threshold: 75,
    ram_alert_enabled: true,
    ram_alert_threshold: 80,
    cpu_alert_enabled: true,
    cpu_alert_threshold: 85,
    cooldown_minutes: 15,
    webhook_url: '',
    is_active: false,
  },
};

describe('InfrastructureDashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'mock_token');
    vi.restoreAllMocks();
  });

  it('renders RAM, CPU and daily peaks in Resources tab and switches to Database and Alerts tabs', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify(mockMetrics),
    });

    render(
      <ToastProvider>
        <InfrastructureDashboard />
      </ToastProvider>
    );

    expect(await screen.findByTestId('infra-resources-tab')).toBeInTheDocument();
    expect(screen.getByText('2.73 GB')).toBeInTheDocument();
    expect(screen.getByText('3.8%')).toBeInTheDocument();
    expect(screen.getByText(/24.4% \(2.82 GB\)/)).toBeInTheDocument();

    // Troca para aba Conexões & Banco (PostgreSQL)
    fireEvent.click(screen.getByTestId('infra-subtab-database'));
    expect(screen.getByTestId('infra-database-tab')).toBeInTheDocument();
    expect(screen.getByTestId('infra-pg-global-card')).toHaveTextContent('6');
    expect(screen.getByTestId('infra-db-size-card')).toHaveTextContent('9.4 MB');

    // Troca para aba Configurações de Alertas (Webhook)
    fireEvent.click(screen.getByTestId('infra-subtab-alerts'));
    expect(screen.getByTestId('infra-alerts-tab')).toBeInTheDocument();
    expect(screen.getByTestId('infra-alerts-form')).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByTestId('alert-webhook-input')).toHaveAttribute('autocomplete', 'off');
  });

  it('saves alert configurations and dispatches test webhook', async () => {
    let savedPayload = null;
    let testedUrl = null;

    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/v1/infrastructure/alerts' && options?.method === 'PUT') {
        savedPayload = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          text: async () => JSON.stringify({ ...savedPayload, is_active: true }),
        });
      }
      if (url === '/api/v1/infrastructure/alerts/test-webhook' && options?.method === 'POST') {
        testedUrl = JSON.parse(options.body).webhook_url;
        return Promise.resolve({
          ok: true,
          text: async () => JSON.stringify({ success: true, status_code: 200, message: 'OK' }),
        });
      }
      return Promise.resolve({
        ok: true,
        text: async () => JSON.stringify(mockMetrics),
      });
    });

    render(
      <ToastProvider>
        <InfrastructureDashboard />
      </ToastProvider>
    );

    await screen.findByTestId('infra-resources-tab');
    fireEvent.click(screen.getByTestId('infra-subtab-alerts'));

    fireEvent.change(screen.getByTestId('alert-ram-slider'), { target: { value: '88' } });
    fireEvent.change(screen.getByTestId('alert-cooldown-select'), { target: { value: '30' } });
    fireEvent.change(screen.getByTestId('alert-webhook-input'), {
      target: { value: 'https://hooks.example.com/alerts' },
    });

    fireEvent.click(screen.getByTestId('test-infra-webhook-btn'));
    await waitFor(() => {
      expect(testedUrl).toBe('https://hooks.example.com/alerts');
    });

    fireEvent.click(screen.getByTestId('save-infra-alerts-btn'));
    await waitFor(() => {
      expect(savedPayload).toMatchObject({
        ram_alert_threshold: 88,
        cooldown_minutes: 30,
        webhook_url: 'https://hooks.example.com/alerts',
      });
    });
  });
});
