import React, { useState } from 'react';
import { MonitorCheck, Copy, Check, CheckCircle2, XCircle } from 'lucide-react';
import { formatUiAuditReportForCopy } from './auditReportFormatters';

export default function UiAuditResultsSection({ audit, onToast }) {
  const [copied, setCopied] = useState(false);
  const uiAudit = audit?.perf_metrics_json?.ui_audit;
  const sections = uiAudit?.sections || [];

  const handleCopyReport = async () => {
    const text = formatUiAuditReportForCopy(audit);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopied(true);
      onToast?.('Relatório copiado para a área de transferência!', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onToast?.('Não foi possível copiar o relatório.', 'error');
    }
  };

  return (
    <div className="audit-card" data-testid="ui-audit-results-section">
      <div className="audit-card-header">
        <div className="audit-card-title-group">
          <MonitorCheck size={18} className="infra-icon-blue" />
          <div>
            <h3>Varredura de Telas &amp; Botões (UI)</h3>
            <p>
              {uiAudit
                ? `${uiAudit.total_sections} tela(s) auditada(s) • ${uiAudit.total_buttons_tested} botão(ões) testado(s) em ${uiAudit.duration_ms} ms`
                : 'Nenhuma varredura de interface anexada nesta execução.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="audit-copy-btn"
          onClick={handleCopyReport}
          data-audit-ignore="true"
          data-testid="copy-ui-audit-report-btn"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span>{copied ? 'Copiado!' : 'Copiar Relatório'}</span>
        </button>
      </div>

      {sections.length === 0 ? (
        <div className="audit-empty-box">
          Execute uma auditoria completa para varrer automaticamente as telas e botões em segundo plano.
        </div>
      ) : (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th>Seção / Entidade</th>
                <th>Botões Testados</th>
                <th>Tempo</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((sec) => (
                <tr key={sec.id}>
                  <td>
                    <div className="audit-section-name">{sec.label}</div>
                    {sec.errors && sec.errors.length > 0 && (
                      <ul className="audit-inline-errors">
                        {sec.errors.map((err, idx) => (
                          <li key={idx}>
                            <strong>[{(err.kind || 'erro').toUpperCase()}]</strong> {err.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td>{sec.buttons_tested}</td>
                  <td>{sec.duration_ms} ms</td>
                  <td>
                    {sec.status === 'ok' ? (
                      <span className="infra-status-pill infra-pill-success">
                        <CheckCircle2 size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                        OK
                      </span>
                    ) : (
                      <span className="infra-status-pill infra-pill-danger">
                        <XCircle size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                        Erro
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
