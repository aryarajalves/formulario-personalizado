import React, { useState, useEffect, useCallback } from 'react';
import { Server, RefreshCw, Cpu, Database, Bell } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  fetchInfrastructureMetricsApi,
  saveInfrastructureAlertsApi,
  testInfrastructureWebhookApi,
} from './infrastructureApi';
import ServerResourcesTab from './ServerResourcesTab';
import DatabasePoolTab from './DatabasePoolTab';
import AlertsConfigTab from './AlertsConfigTab';
import './InfrastructureDashboard.css';

export default function InfrastructureDashboard() {
  const [activeSubTab, setActiveSubTab] = useState('resources');
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const { addToast } = useToast();

  const loadMetrics = useCallback(
    async (isManualRefresh = false) => {
      const token = localStorage.getItem('auth_token');
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const data = await fetchInfrastructureMetricsApi(token);
        setMetrics(data);
        if (isManualRefresh) {
          addToast('Métricas atualizadas com sucesso!', 'success');
        }
      } catch (err) {
        addToast(err.message || 'Erro ao carregar métricas de infraestrutura.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [addToast]
  );

  useEffect(() => {
    loadMetrics(false);
  }, [loadMetrics]);

  const handleSaveAlerts = async (payload) => {
    const token = localStorage.getItem('auth_token');
    setSavingAlerts(true);
    try {
      const updated = await saveInfrastructureAlertsApi(payload, token);
      setMetrics((prev) => (prev ? { ...prev, alerts: updated } : prev));
      addToast('Configurações de alertas salvas com sucesso!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao salvar configurações de alertas.', 'error');
    } finally {
      setSavingAlerts(false);
    }
  };

  const handleTestWebhook = async (webhookUrl) => {
    const token = localStorage.getItem('auth_token');
    setTestingWebhook(true);
    try {
      const res = await testInfrastructureWebhookApi(webhookUrl, token);
      addToast(res.message || 'Webhook de teste enviado com sucesso!', 'success');
    } catch (err) {
      addToast(err.message || 'Falha ao enviar webhook de teste.', 'error');
    } finally {
      setTestingWebhook(false);
    }
  };

  const ramBadge = metrics ? `${metrics.ram.percent.toFixed(1)}% RAM` : '—';
  const poolBadge = metrics ? `${metrics.database.percent.toFixed(1)}% Pool` : '—';
  const alertActive = Boolean(metrics?.alerts?.is_active);

  return (
    <div className="infra-page" data-testid="infrastructure-dashboard">
      <div className="infra-page-header">
        <div className="infra-header-left">
          <div className="infra-header-icon">
            <Server size={20} />
          </div>
          <div>
            <h2>Infraestrutura &amp; Recursos do Servidor</h2>
            <p>
              Métricas de RAM, CPU, Conexões do PostgreSQL e Webhooks de notificação (Horário Oficial de Brasília).
            </p>
          </div>
        </div>
        <button
          type="button"
          className="infra-refresh-btn"
          onClick={() => loadMetrics(true)}
          disabled={refreshing || loading}
          data-testid="infra-refresh-btn"
        >
          <RefreshCw size={15} className={refreshing ? 'infra-spin' : ''} />
          <span>{refreshing ? 'Atualizando...' : 'Atualizar'}</span>
        </button>
      </div>

      {/* Sub-abas */}
      <div className="infra-subtabs">
        <button
          type="button"
          className={`infra-subtab-btn ${activeSubTab === 'resources' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('resources')}
          data-testid="infra-subtab-resources"
        >
          <Cpu size={15} />
          <span>Recursos do Servidor (RAM &amp; CPU)</span>
          <span className="infra-subtab-badge">{ramBadge}</span>
        </button>

        <button
          type="button"
          className={`infra-subtab-btn ${activeSubTab === 'database' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('database')}
          data-testid="infra-subtab-database"
        >
          <Database size={15} />
          <span>Conexões &amp; Banco (PostgreSQL)</span>
          <span className="infra-subtab-badge">{poolBadge}</span>
        </button>

        <button
          type="button"
          className={`infra-subtab-btn ${activeSubTab === 'alerts' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('alerts')}
          data-testid="infra-subtab-alerts"
        >
          <Bell size={15} />
          <span>Configurações de Alertas (Webhook)</span>
          <span className={`infra-subtab-badge ${alertActive ? 'badge-active' : ''}`}>
            {alertActive ? 'Ativo' : 'Inativo'}
          </span>
        </button>
      </div>

      {loading && !metrics ? (
        <div className="infra-loading-state" data-testid="infra-loading">
          Carregando métricas do servidor...
        </div>
      ) : metrics ? (
        <>
          {activeSubTab === 'resources' && <ServerResourcesTab metrics={metrics} />}
          {activeSubTab === 'database' && <DatabasePoolTab metrics={metrics} />}
          {activeSubTab === 'alerts' && (
            <AlertsConfigTab
              initialConfig={metrics.alerts}
              onSave={handleSaveAlerts}
              onTestWebhook={handleTestWebhook}
              saving={savingAlerts}
              testing={testingWebhook}
            />
          )}
        </>
      ) : (
        <div className="infra-loading-state">
          Não foi possível carregar os dados de infraestrutura. Clique em &quot;Atualizar&quot; para tentar novamente.
        </div>
      )}
    </div>
  );
}
