import React, { useState, useEffect } from 'react';
import { Bell, Send, Save } from 'lucide-react';

export default function AlertsConfigTab({
  initialConfig,
  onSave,
  onTestWebhook,
  saving,
  testing,
}) {
  const [poolEnabled, setPoolEnabled] = useState(true);
  const [poolThreshold, setPoolThreshold] = useState(75);
  const [ramEnabled, setRamEnabled] = useState(true);
  const [ramThreshold, setRamThreshold] = useState(80);
  const [cpuEnabled, setCpuEnabled] = useState(true);
  const [cpuThreshold, setCpuThreshold] = useState(85);
  const [cooldownMinutes, setCooldownMinutes] = useState(15);
  const [webhookUrl, setWebhookUrl] = useState('');

  useEffect(() => {
    if (!initialConfig) return;
    setPoolEnabled(Boolean(initialConfig.pool_alert_enabled));
    setPoolThreshold(Number(initialConfig.pool_alert_threshold ?? 75));
    setRamEnabled(Boolean(initialConfig.ram_alert_enabled));
    setRamThreshold(Number(initialConfig.ram_alert_threshold ?? 80));
    setCpuEnabled(Boolean(initialConfig.cpu_alert_enabled));
    setCpuThreshold(Number(initialConfig.cpu_alert_threshold ?? 85));
    setCooldownMinutes(Number(initialConfig.cooldown_minutes ?? 15));
    setWebhookUrl(initialConfig.webhook_url || '');
  }, [initialConfig]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSave({
      pool_alert_enabled: poolEnabled,
      pool_alert_threshold: Number(poolThreshold),
      ram_alert_enabled: ramEnabled,
      ram_alert_threshold: Number(ramThreshold),
      cpu_alert_enabled: cpuEnabled,
      cpu_alert_threshold: Number(cpuThreshold),
      cooldown_minutes: Number(cooldownMinutes),
      webhook_url: webhookUrl.trim() || null,
    });
  };

  return (
    <div className="infra-tab-content" data-testid="infra-alerts-tab">
      <form
        onSubmit={handleSubmit}
        className="infra-alerts-card"
        autoComplete="off"
        data-testid="infra-alerts-form"
      >
        <div className="infra-alerts-header">
          <div className="infra-alerts-icon-box">
            <Bell size={18} />
          </div>
          <div>
            <h3>Central de Notificações e Webhooks</h3>
            <p>
              Ajuste as porcentagens de disparo para Conexões, RAM e CPU, e conecte seu Webhook (Discord, n8n, Slack, WhatsApp).
            </p>
          </div>
        </div>

        <div className="infra-sliders-grid">
          {/* Pool Banco */}
          <div className="infra-slider-card">
            <div className="infra-slider-header">
              <label className="infra-checkbox-label">
                <input
                  type="checkbox"
                  checked={poolEnabled}
                  onChange={(e) => setPoolEnabled(e.target.checked)}
                  data-testid="alert-pool-checkbox"
                />
                <span>Alerta Pool Banco</span>
              </label>
              <strong className="infra-slider-value">{poolThreshold}%</strong>
            </div>
            <input
              type="range"
              min="20"
              max="95"
              step="1"
              value={poolThreshold}
              onChange={(e) => setPoolThreshold(Number(e.target.value))}
              disabled={!poolEnabled}
              className="infra-range-input"
              data-testid="alert-pool-slider"
            />
            <div className="infra-slider-scale">
              <span>20% (Sensível)</span>
              <span>60% (Recomendado)</span>
              <span>95% (Crítico)</span>
            </div>
          </div>

          {/* RAM VPS */}
          <div className="infra-slider-card">
            <div className="infra-slider-header">
              <label className="infra-checkbox-label">
                <input
                  type="checkbox"
                  checked={ramEnabled}
                  onChange={(e) => setRamEnabled(e.target.checked)}
                  data-testid="alert-ram-checkbox"
                />
                <span>Alerta de RAM (VPS)</span>
              </label>
              <strong className="infra-slider-value">{ramThreshold}%</strong>
            </div>
            <input
              type="range"
              min="50"
              max="95"
              step="1"
              value={ramThreshold}
              onChange={(e) => setRamThreshold(Number(e.target.value))}
              disabled={!ramEnabled}
              className="infra-range-input"
              data-testid="alert-ram-slider"
            />
            <div className="infra-slider-scale">
              <span>50%</span>
              <span>80% (Recomendado)</span>
              <span>95% (Risco OOM)</span>
            </div>
          </div>

          {/* CPU */}
          <div className="infra-slider-card">
            <div className="infra-slider-header">
              <label className="infra-checkbox-label">
                <input
                  type="checkbox"
                  checked={cpuEnabled}
                  onChange={(e) => setCpuEnabled(e.target.checked)}
                  data-testid="alert-cpu-checkbox"
                />
                <span>Alerta de CPU</span>
              </label>
              <strong className="infra-slider-value">{cpuThreshold}%</strong>
            </div>
            <input
              type="range"
              min="50"
              max="95"
              step="1"
              value={cpuThreshold}
              onChange={(e) => setCpuThreshold(Number(e.target.value))}
              disabled={!cpuEnabled}
              className="infra-range-input"
              data-testid="alert-cpu-slider"
            />
            <div className="infra-slider-scale">
              <span>50%</span>
              <span>85% (Recomendado)</span>
              <span>95% (Gargalo)</span>
            </div>
          </div>
        </div>

        <div className="infra-form-section">
          <label htmlFor="infra-cooldown-select" className="infra-field-label">
            Intervalo Anti-Spam (Cooldown)
          </label>
          <select
            id="infra-cooldown-select"
            value={cooldownMinutes}
            onChange={(e) => setCooldownMinutes(Number(e.target.value))}
            className="infra-select-input"
            data-testid="alert-cooldown-select"
          >
            <option value={5}>5 minutos</option>
            <option value={15}>15 minutos (Recomendado)</option>
            <option value={30}>30 minutos</option>
            <option value={60}>60 minutos (1 hora)</option>
          </select>
          <small className="infra-field-hint">
            Evita flood de alertas caso a alta carga persista por muito tempo.
          </small>
        </div>

        <div className="infra-form-section">
          <label htmlFor="infra-webhook-url" className="infra-field-label">
            URL do Webhook de Notificação
          </label>
          <div className="infra-webhook-row">
            <input
              id="infra-webhook-url"
              name="infra_alert_webhook_endpoint"
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              placeholder="https://webhook.site/seu-endpoint"
              className="infra-text-input"
              data-testid="alert-webhook-input"
            />
            <button
              type="button"
              className="infra-test-webhook-btn"
              disabled={testing || !webhookUrl.trim()}
              onClick={() => onTestWebhook(webhookUrl.trim())}
              data-testid="test-infra-webhook-btn"
            >
              <Send size={15} />
              <span>{testing ? 'Enviando...' : 'Testar Webhook'}</span>
            </button>
          </div>
        </div>

        <div className="infra-alerts-footer">
          <button
            type="submit"
            className="primary-btn"
            disabled={saving}
            data-testid="save-infra-alerts-btn"
          >
            <Save size={16} />
            <span>{saving ? 'Salvando...' : 'Salvar Configurações'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
