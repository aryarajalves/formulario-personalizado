import React, { useState, useEffect } from 'react';
import { ShieldCheck, CheckCircle2, XCircle, Loader2, Clock } from 'lucide-react';

function formatStopwatch(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  const tenths = Math.floor((ms % 1000) / 100);
  return `${minutes}:${seconds}.${tenths}`;
}

export default function AuditProgressModal({
  isOpen,
  stage = 1,
  stageLabel = 'Executando auditoria de backend...',
  progressPercent = 20,
  testedSections = [],
}) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setElapsedMs(0);
      return undefined;
    }
    const startedAt = Date.now();
    const interval = setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="audit-progress-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-progress-title"
      data-testid="audit-progress-modal-overlay"
    >
      <div className="audit-progress-modal" data-testid="audit-progress-modal-content">
        <div className="audit-progress-top">
          <div className="audit-progress-title-row">
            <div className="audit-progress-icon">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 id="audit-progress-title">Auditoria de Plataforma em Andamento</h3>
              <p className="audit-progress-subtitle">
                Etapa {stage}/3 — {stageLabel}
              </p>
            </div>
          </div>
          <div className="audit-stopwatch-badge" data-testid="audit-stopwatch">
            <Clock size={14} />
            <span>{formatStopwatch(elapsedMs)}</span>
          </div>
        </div>

        <div className="audit-progress-steps">
          <span className={stage >= 1 ? 'step-active' : ''}>1/3 Backend</span>
          <span className={stage >= 2 ? 'step-active' : ''}>2/3 Telas e Botões</span>
          <span className={stage >= 3 ? 'step-active' : ''}>3/3 Salvando Relatório</span>
        </div>

        <div className="audit-progress-track">
          <div
            className="audit-progress-fill"
            style={{ width: `${Math.min(100, Math.max(8, progressPercent))}%` }}
          />
        </div>

        <div className="audit-live-list-wrapper">
          <div className="audit-live-list-header">
            <Loader2 size={14} className="infra-spin" />
            <span>Telas auditadas ao vivo ({testedSections.length})</span>
          </div>
          <div className="audit-live-list" data-testid="audit-live-sections-list">
            {testedSections.length === 0 ? (
              <div className="audit-live-empty">
                Aguardando início da varredura de telas em segundo plano...
              </div>
            ) : (
              testedSections.map((sec) => (
                <div key={sec.id} className="audit-live-item">
                  <span className="audit-live-item-name">
                    {sec.status === 'ok' ? (
                      <CheckCircle2 size={14} className="audit-text-ok" />
                    ) : (
                      <XCircle size={14} className="audit-text-err" />
                    )}
                    <span>{sec.label}</span>
                  </span>
                  <span className="audit-live-item-meta">
                    {sec.buttons_tested} bot. • {sec.duration_ms} ms
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
