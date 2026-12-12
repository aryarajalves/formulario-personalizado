import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  History, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ChevronDown, 
  ChevronUp 
} from 'lucide-react';
import './WebhookLogsSection.css';

export default function WebhookLogsSection({
  formId,
  webhookUrl,
  testingWebhook = false,
  pollIntervalMs = 3000,
}) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isSectionCollapsed, setIsSectionCollapsed] = useState(false);
  const [isListExpanded, setIsListExpanded] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const inFlightRef = useRef(false);
  const prevTestingRef = useRef(testingWebhook);

  const fetchLogs = useCallback(async ({ silent = false } = {}) => {
    if (!formId || inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      const token = localStorage.getItem('auth_token');
      const statusQuery = statusFilter !== 'all' ? `&status=${encodeURIComponent(statusFilter)}` : '';
      const res = await fetch(`/api/v1/forms/${formId}/webhook/logs?limit=10${statusQuery}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Não foi possível carregar os logs de webhook.');
      const data = await res.json();
      setLogs(data.logs || []);
      setError(null);
    } catch (err) {
      if (!silent) {
        setError(err.message);
      }
    } finally {
      inFlightRef.current = false;
      if (!silent) {
        setLoading(false);
      }
    }
  }, [formId, statusFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Atualiza imediatamente assim que o "Disparar Webhook de Teste" termina
  useEffect(() => {
    if (prevTestingRef.current && !testingWebhook) {
      fetchLogs({ silent: true });
    }
    prevTestingRef.current = testingWebhook;
  }, [testingWebhook, fetchLogs]);

  // Atualização contínua em tempo real enquanto a seção está aberta e a aba visível
  useEffect(() => {
    if (!formId || isSectionCollapsed || !pollIntervalMs || pollIntervalMs <= 0) {
      return undefined;
    }

    const pollIfVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      fetchLogs({ silent: true });
    };

    const intervalId = setInterval(pollIfVisible, pollIntervalMs);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchLogs({ silent: true });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [formId, isSectionCollapsed, pollIntervalMs, fetchLogs]);

  const visibleLogs = isListExpanded ? logs : logs.slice(0, 2);
  const hasMoreLogs = logs.length > 2;

  return (
    <div 
      className={`webhook-logs-container ${isSectionCollapsed ? 'collapsed' : ''}`} 
      data-testid="webhook-logs-section"
    >
      <div className="webhook-logs-header">
        <button
          type="button"
          className="webhook-logs-title-btn"
          onClick={() => setIsSectionCollapsed(!isSectionCollapsed)}
          data-testid="toggle-section-collapse-btn"
          title={isSectionCollapsed ? 'Expandir histórico de disparos' : 'Recolher histórico de disparos'}
          aria-expanded={!isSectionCollapsed}
        >
          <History size={16} />
          <h4>Histórico de Disparos de Webhook</h4>
          {logs.length > 0 && (
            <span className="webhook-logs-count-badge" data-testid="webhook-logs-count-badge">
              {logs.length}
            </span>
          )}
          {isSectionCollapsed ? (
            <ChevronDown size={15} className="section-chevron" />
          ) : (
            <ChevronUp size={15} className="section-chevron" />
          )}
        </button>

        <div className="webhook-logs-header-actions">
          {!isSectionCollapsed && (
            <>
              <span
                className="webhook-logs-live-pill"
                data-testid="webhook-logs-live-pill"
                title="Atualizando automaticamente a cada 3 segundos"
              >
                <span className="webhook-logs-live-dot" />
                Ao vivo
              </span>
              <select
                className="webhook-logs-filter-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setIsListExpanded(false);
                }}
                aria-label="Filtrar disparos por status"
                data-testid="webhook-logs-status-filter"
              >
                <option value="all">Todos os disparos</option>
                <option value="success">Apenas sucesso</option>
                <option value="error">Apenas erros</option>
              </select>
            </>
          )}
          <button
            type="button"
            className="webhook-logs-refresh-btn"
            onClick={() => fetchLogs()}
            disabled={loading}
            data-testid="refresh-webhook-logs-btn"
            title="Atualizar histórico"
          >
            <RefreshCw size={13} className={loading ? 'spinning' : ''} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {!isSectionCollapsed && (
        <>
          {error && (
            <div className="webhook-logs-error">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          {loading && logs.length === 0 ? (
            <div className="webhook-logs-loading">Carregando histórico de entregas...</div>
          ) : logs.length === 0 ? (
            <div className="webhook-logs-empty" data-testid="webhook-logs-empty">
              {statusFilter === 'success'
                ? 'Nenhum disparo com sucesso registrado até o momento.'
                : statusFilter === 'error'
                  ? 'Nenhum disparo com erro registrado até o momento.'
                  : 'Nenhum disparo registrado ainda. Realize um disparo de teste ou preencha o formulário para visualizar os registros de auditoria.'}
            </div>
          ) : (
            <>
              <div className="webhook-logs-list" data-testid="webhook-logs-list">
                {visibleLogs.map((log) => (
                  <div key={log.id} className="webhook-log-item" data-testid={`webhook-log-item-${log.id}`}>
                    <div className="webhook-log-left">
                      {log.success ? (
                        <span className="log-status-badge success" title="Entrega bem-sucedida">
                          <CheckCircle2 size={13} /> {log.status_code || 200}
                        </span>
                      ) : (
                        <span className="log-status-badge error" title="Falha no disparo">
                          <AlertCircle size={13} /> {log.status_code ? log.status_code : 'Erro'}
                        </span>
                      )}
                      <span className="webhook-log-url" title={log.webhook_url}>
                        {log.webhook_url}
                      </span>
                    </div>

                    <div className="webhook-log-right">
                      {log.duration_ms !== null && log.duration_ms !== undefined && (
                        <span className="webhook-log-duration">
                          <Clock size={11} /> {log.duration_ms}ms
                        </span>
                      )}
                      <span className="webhook-log-date">{log.created_at}</span>
                    </div>

                    {log.error_message && (
                      <div className="webhook-log-err-desc">
                        <strong>Erro:</strong> {log.error_message}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {hasMoreLogs && (
                <button
                  type="button"
                  className="webhook-logs-toggle-expand-btn"
                  onClick={() => setIsListExpanded(!isListExpanded)}
                  data-testid="toggle-webhook-logs-expand-btn"
                >
                  {isListExpanded ? (
                    <>
                      <ChevronUp size={14} />
                      <span>Recolher para os 2 primeiros disparos</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown size={14} />
                      <span>Mostrar mais ({logs.length - 2} disparos restantes)</span>
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
