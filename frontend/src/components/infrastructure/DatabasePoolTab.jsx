import React from 'react';
import { Database, Clock, Server, Layers, HardDrive } from 'lucide-react';

const getPoolBadgeClass = (status) => {
  if (status === 'Crítico') return 'infra-pill-danger';
  if (status === 'Atenção') return 'infra-pill-warning';
  return 'infra-pill-success';
};

export default function DatabasePoolTab({ metrics }) {
  const { database, peaks, alerts } = metrics;
  const isPeakHigh = peaks.max_pool_percent >= alerts.pool_alert_threshold;

  return (
    <div className="infra-tab-content" data-testid="infra-database-tab">
      <div className="infra-cards-grid-3">
        {/* Card Conexões em Uso Agora */}
        <div className="infra-card" data-testid="infra-pool-current-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <Database size={16} className="infra-icon-blue" />
              <span>Conexões em Uso Agora</span>
            </div>
            <span className={`infra-status-pill ${getPoolBadgeClass(database.status)}`}>
              • {database.status}
            </span>
          </div>

          <div className="infra-metric-primary">
            <strong>{database.in_use}</strong>
            <span className="infra-metric-sub">
              / {database.max_capacity} ({database.percent.toFixed(1)}%)
            </span>
          </div>

          <div className="infra-progress-track">
            <div
              className={`infra-progress-bar ${database.percent >= alerts.pool_alert_threshold ? 'bar-danger' : 'bar-blue'}`}
              style={{ width: `${Math.min(100, Math.max(2, database.percent))}%` }}
            />
          </div>

          <div className="infra-card-footer-single">
            {database.standby} conexões em standby no pool ({database.open_in_project} abertas no projeto).
          </div>
        </div>

        {/* Card Maior Pico Registrado Hoje */}
        <div className="infra-card" data-testid="infra-pool-peak-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <Clock size={16} className="infra-icon-green" />
              <span>Maior Pico Registrado Hoje</span>
            </div>
            <span className={`infra-status-pill ${isPeakHigh ? 'infra-pill-warning' : 'infra-pill-success'}`}>
              {isPeakHigh ? 'Pico Alto' : '✓ Pico Seguro'}
            </span>
          </div>

          <div className="infra-metric-primary">
            <strong>{peaks.max_pool_used}</strong>
            <span className="infra-metric-sub">
              / {peaks.max_pool_capacity} ({peaks.max_pool_percent.toFixed(1)}%)
            </span>
          </div>

          <div className="infra-progress-track">
            <div
              className={`infra-progress-bar ${isPeakHigh ? 'bar-warning' : 'bar-green'}`}
              style={{ width: `${Math.min(100, Math.max(2, peaks.max_pool_percent))}%` }}
            />
          </div>

          <div className="infra-card-footer-single">
            Horário do pico: <strong>{peaks.max_pool_at || '—'}</strong> (Horário de Brasília)
          </div>
        </div>

        {/* Card Capacidade do Projeto (Pool) */}
        <div className="infra-card" data-testid="infra-pool-capacity-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <Server size={16} className="infra-icon-slate" />
              <span>Capacidade do Projeto (Pool)</span>
            </div>
          </div>

          <div className="infra-metric-primary">
            <strong>{database.max_capacity}</strong>
            <span className="infra-metric-sub">conexões simultâneas máx</span>
          </div>

          <ul className="infra-bullet-details">
            <li>
              Workers Uvicorn: <strong>{database.uvicorn_workers} worker ativo</strong>
            </li>
            <li>
              Pool Base: <strong>{database.pool_base_per_worker * database.uvicorn_workers} conexões</strong> ({database.pool_base_per_worker}/worker)
            </li>
            <li>
              Overflow Reserva: <strong>+{database.overflow_per_worker * database.uvicorn_workers} temporárias</strong> (+{database.overflow_per_worker}/worker)
            </li>
          </ul>
        </div>
      </div>

      {/* Linha inferior com 2 cards */}
      <div className="infra-cards-grid-2">
        {/* Conexões Globais do PostgreSQL */}
        <div className="infra-card" data-testid="infra-pg-global-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <Layers size={16} className="infra-icon-purple" />
              <span>Conexões Globais do PostgreSQL</span>
            </div>
            <span className="infra-status-pill infra-pill-purple">Todos os Serviços</span>
          </div>

          <div className="infra-metric-primary">
            <strong>{database.global_total_connections}</strong>
            <span className="infra-metric-sub">conexões abertas no servidor</span>
          </div>

          <ul className="infra-bullet-details">
            <li>
              Ativas executando queries:{' '}
              <strong className="infra-text-blue">{database.global_active_queries} conexões</strong>
            </li>
            <li>
              Ociosas em standby: <strong>{database.global_idle_connections} conexões</strong>
            </li>
          </ul>
        </div>

        {/* Tamanho do Banco no Disco */}
        <div className="infra-card" data-testid="infra-db-size-card">
          <div className="infra-card-header">
            <div className="infra-card-title">
              <HardDrive size={16} className="infra-icon-amber" />
              <span>Tamanho do Banco no Disco</span>
            </div>
            <span className="infra-status-pill infra-pill-amber">Armazenamento</span>
          </div>

          <div className="infra-metric-primary">
            <strong>{database.database_size_mb.toFixed(1)} MB</strong>
            <span className="infra-metric-sub">({database.database_name})</span>
          </div>

          <ul className="infra-bullet-details">
            <li>
              Banco deste projeto ({database.database_name}):{' '}
              <strong>{database.database_size_mb.toFixed(1)} MB</strong>
            </li>
            <li>
              Total do Cluster (Todos os Bancos):{' '}
              <strong>{database.cluster_size_mb.toFixed(1)} MB</strong>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
