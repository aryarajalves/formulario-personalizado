import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Database,
  Plug,
  ExternalLink,
} from 'lucide-react';
import { formatIssuesForCopy } from './auditReportFormatters';

export default function AuditDetailsSections({
  audit,
  issuesRef,
  onToast,
  onOpenFormEntity,
}) {
  const [issueFilter, setIssueFilter] = useState('all');
  const [copiedIssues, setCopiedIssues] = useState(false);

  const issues = audit?.issues_json || [];
  const modules = audit?.perf_metrics_json?.modules || [];
  const integrations = audit?.perf_metrics_json?.integrations || [];

  const filteredIssues = issues.filter((item) => {
    if (issueFilter === 'all') return true;
    return item.severity === issueFilter;
  });

  const handleCopyIssues = async () => {
    const labelMap = { all: 'Todos', error: 'Erros', warning: 'Avisos' };
    const text = formatIssuesForCopy(filteredIssues, labelMap[issueFilter]);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedIssues(true);
      onToast?.('Problemas copiados para a área de transferência!', 'success');
      setTimeout(() => setCopiedIssues(false), 2500);
    } catch {
      onToast?.('Não foi possível copiar os problemas.', 'error');
    }
  };

  return (
    <div className="audit-details-stack">
      {/* Problemas Detectados */}
      <div className="audit-card" ref={issuesRef} data-testid="audit-issues-section">
        <div className="audit-card-header">
          <div className="audit-card-title-group">
            <AlertTriangle size={18} className="infra-icon-amber" />
            <div>
              <h3>Problemas Detectados ({issues.length})</h3>
              <p>Lista consolidada de erros e avisos com instruções de como resolver.</p>
            </div>
          </div>

          <div className="audit-issues-toolbar">
            <div className="audit-filter-pills">
              <button
                type="button"
                className={`audit-filter-btn ${issueFilter === 'all' ? 'active' : ''}`}
                onClick={() => setIssueFilter('all')}
                data-testid="issues-filter-all"
              >
                Todos ({issues.length})
              </button>
              <button
                type="button"
                className={`audit-filter-btn ${issueFilter === 'error' ? 'active' : ''}`}
                onClick={() => setIssueFilter('error')}
                data-testid="issues-filter-error"
              >
                Erros ({issues.filter((i) => i.severity === 'error').length})
              </button>
              <button
                type="button"
                className={`audit-filter-btn ${issueFilter === 'warning' ? 'active' : ''}`}
                onClick={() => setIssueFilter('warning')}
                data-testid="issues-filter-warning"
              >
                Avisos ({issues.filter((i) => i.severity === 'warning').length})
              </button>
            </div>

            <button
              type="button"
              className="audit-copy-btn"
              onClick={handleCopyIssues}
              data-audit-ignore="true"
              data-testid="copy-audit-issues-btn"
            >
              {copiedIssues ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedIssues ? 'Copiado!' : 'Copiar Problemas'}</span>
            </button>
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="audit-empty-ok">
            <CheckCircle2 size={18} />
            <span>Nenhum problema encontrado neste filtro. Tudo certo!</span>
          </div>
        ) : (
          <div className="audit-issues-list">
            {filteredIssues.map((issue, idx) => (
              <div key={idx} className={`audit-issue-item severity-${issue.severity}`}>
                <div className="audit-issue-top">
                  <div className="audit-issue-badges">
                    <span
                      className={`infra-status-pill ${
                        issue.severity === 'error' ? 'infra-pill-danger' : 'infra-pill-warning'
                      }`}
                    >
                      {issue.severity === 'error' ? 'Erro' : 'Aviso'}
                    </span>
                    <span className="audit-category-tag">{issue.category}</span>
                    <strong className="audit-issue-section">{issue.section}</strong>
                    {issue.entity_title && (
                      <span className="audit-entity-tag">
                        {issue.entity_title} (#{issue.entity_id})
                      </span>
                    )}
                  </div>

                  {issue.entity_id && onOpenFormEntity && (
                    <button
                      type="button"
                      className="audit-open-entity-btn"
                      onClick={() => onOpenFormEntity(issue.entity_id)}
                      data-audit-ignore="true"
                    >
                      <ExternalLink size={13} />
                      <span>Abrir Formulário</span>
                    </button>
                  )}
                </div>

                <p className="audit-issue-msg">{issue.message}</p>
                <p className="audit-issue-rec">
                  <strong>Como resolver:</strong> {issue.recommendation}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Grid de Integrações + Profiler SQL */}
      <div className="infra-cards-grid-2">
        <div className="audit-card" data-testid="audit-integrations-section">
          <div className="audit-card-header">
            <div className="audit-card-title-group">
              <Plug size={18} className="infra-icon-blue" />
              <div>
                <h3>Saúde das Integrações</h3>
                <p>Status atual de banco, storage, e-mail, Google Agenda e webhooks.</p>
              </div>
            </div>
          </div>
          <div className="audit-simple-list">
            {integrations.map((item, idx) => (
              <div key={idx} className="audit-simple-row">
                <div>
                  <div className="audit-simple-title">{item.name}</div>
                  <div className="audit-simple-detail">{item.detail}</div>
                </div>
                <span
                  className={`infra-status-pill ${
                    item.status === 'ok'
                      ? 'infra-pill-success'
                      : item.status === 'error'
                        ? 'infra-pill-danger'
                        : 'infra-pill-warning'
                  }`}
                >
                  {item.status === 'ok' ? 'OK' : item.status === 'error' ? 'Erro' : 'Aviso'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="audit-card" data-testid="audit-sql-profiler-section">
          <div className="audit-card-header">
            <div className="audit-card-title-group">
              <Database size={18} className="infra-icon-purple" />
              <div>
                <h3>Profiler de Consultas SQL</h3>
                <p>
                  Média: {audit?.avg_db_query_ms ?? 0} ms • Máx: {audit?.max_db_query_ms ?? 0} ms • Total:{' '}
                  {audit?.total_sql_queries ?? 0} queries
                </p>
              </div>
            </div>
          </div>
          <div className="audit-simple-list">
            {modules.map((mod, idx) => (
              <div key={idx} className="audit-simple-row">
                <div>
                  <div className="audit-simple-title">{mod.module}</div>
                  <div className="audit-simple-detail">
                    {mod.records} registro(s) • {mod.queries} query(s)
                  </div>
                </div>
                <span
                  className={`infra-status-pill ${
                    mod.speed === 'fast'
                      ? 'infra-pill-success'
                      : mod.speed === 'attention'
                        ? 'infra-pill-warning'
                        : 'infra-pill-danger'
                  }`}
                >
                  {mod.duration_ms} ms
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
