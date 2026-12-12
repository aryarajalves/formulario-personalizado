import React from 'react';
import { HardDrive, Cpu, Zap, ShieldCheck } from 'lucide-react';

const getStatusBadgeClass = (status) => {
  if (status === 'Crítico') return 'infra-pill-danger';
  if (status === 'Atenção') return 'infra-pill-warning';
  return 'infra-pill-success';
};

export default function ServerResourcesTab({ metrics }) {
  const { ram, cpu, peaks, alerts } = metrics;

  return (
    <div className="infra-tab-content" data-testid="infra-resources-tab">
      <div className="infra-cards-grid-3">
        {/* Card RAM */}
        <div className="infra-card" data-testid="infra-ram-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <HardDrive size={16} className="infra-icon-blue" />
              <span>Memória RAM (VPS)</span>
            </div>
            <span className={`infra-status-pill ${getStatusBadgeClass(ram.status)}`}>
              • {ram.status}
            </span>
          </div>

          <div className="infra-metric-primary">
            <strong>{ram.used_gb.toFixed(2)} GB</strong>
            <span className="infra-metric-sub">
              / {ram.total_gb.toFixed(2)} GB ({ram.percent.toFixed(1)}%)
            </span>
          </div>

          <div className="infra-progress-track">
            <div
              className={`infra-progress-bar ${ram.percent >= alerts.ram_alert_threshold ? 'bar-danger' : 'bar-blue'}`}
              style={{ width: `${Math.min(100, Math.max(2, ram.percent))}%` }}
            />
          </div>

          <div className="infra-card-footer-split">
            <span>
              Resta livre: <strong>{ram.free_gb.toFixed(2)} GB</strong>
            </span>
            <span>
              Contêiner API: <strong>{ram.api_container_mb.toFixed(1)} MB</strong>
            </span>
          </div>
        </div>

        {/* Card CPU */}
        <div className="infra-card" data-testid="infra-cpu-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <Cpu size={16} className="infra-icon-blue" />
              <span>Processamento (CPU)</span>
            </div>
            <span className={`infra-status-pill ${getStatusBadgeClass(cpu.status)}`}>
              • {cpu.status}
            </span>
          </div>

          <div className="infra-metric-primary">
            <strong>{cpu.percent.toFixed(1)}%</strong>
            <span className="infra-metric-sub">({cpu.vcpus} vCPUs disponíveis)</span>
          </div>

          <div className="infra-progress-track">
            <div
              className={`infra-progress-bar ${cpu.percent >= alerts.cpu_alert_threshold ? 'bar-danger' : 'bar-blue'}`}
              style={{ width: `${Math.min(100, Math.max(2, cpu.percent))}%` }}
            />
          </div>

          <div className="infra-card-footer-single">
            Alerta dispara quando o uso sustentado passar de <strong>{alerts.cpu_alert_threshold}%</strong>.
          </div>
        </div>

        {/* Card Maiores Picos (24h) */}
        <div className="infra-card" data-testid="infra-peaks-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <Zap size={16} className="infra-icon-amber" />
              <span>Maiores Picos de Hardware (24h)</span>
            </div>
            <span className="infra-status-pill infra-pill-amber">Hoje</span>
          </div>

          <div className="infra-peak-list">
            <div className="infra-peak-item">
              <div className="infra-peak-row">
                <span className="infra-peak-label">Pico Máximo de RAM:</span>
                <strong className="infra-peak-value">
                  {peaks.max_ram_percent.toFixed(1)}% ({peaks.max_ram_used_gb.toFixed(2)} GB)
                </strong>
              </div>
              <span className="infra-peak-time">
                Registrado em: {peaks.max_ram_at || '—'} (Horário de Brasília)
              </span>
            </div>

            <div className="infra-peak-divider" />

            <div className="infra-peak-item">
              <div className="infra-peak-row">
                <span className="infra-peak-label">Pico Máximo de CPU:</span>
                <strong className="infra-peak-value">{peaks.max_cpu_percent.toFixed(1)}%</strong>
              </div>
              <span className="infra-peak-time">
                Registrado em: {peaks.max_cpu_at || '—'} (Horário de Brasília)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card Diretrizes */}
      <div className="infra-guidelines-card">
        <div className="infra-guidelines-icon">
          <ShieldCheck size={18} />
        </div>
        <div>
          <h4>Diretrizes de Infraestrutura do Servidor</h4>
          <p>
            Todos os horários de picos acima seguem o <strong>Horário Oficial de Brasília (UTC-3)</strong>.
            Caso o consumo de memória RAM passe do limite configurado (<strong>{alerts.ram_alert_threshold}%</strong>),
            um alerta será disparado automaticamente para o Webhook configurado para evitar sobrecarga por falta de memória (OOM Killer).
          </p>
        </div>
      </div>
    </div>
  );
}
