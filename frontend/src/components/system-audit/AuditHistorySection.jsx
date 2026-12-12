import React from 'react';
import { History, Trash2, ChevronLeft, ChevronRight, Eye } from 'lucide-react';

export const formatBrtDateTime = (isoString) => {
  if (!isoString) return '—';
  try {
    const raw = String(isoString).trim();
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    const normalized = hasTz ? raw : `${raw}Z`;
    return new Date(normalized).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
    });
  } catch {
    return String(isoString);
  }
};

export default function AuditHistorySection({
  historyItems,
  selectedAuditId,
  page,
  totalPages,
  total,
  onSelectAudit,
  onRequestDelete,
  onChangePage,
}) {
  return (
    <div className="audit-card" data-testid="audit-history-section">
      <div className="audit-card-header">
        <div className="audit-card-title-group">
          <History size={18} className="infra-icon-slate" />
          <div>
            <h3>Histórico de Auditorias ({total})</h3>
            <p>Clique em qualquer execução anterior para inspecionar o relatório detalhado.</p>
          </div>
        </div>
      </div>

      {historyItems.length === 0 ? (
        <div className="audit-empty-box">Nenhuma auditoria registrada ainda.</div>
      ) : (
        <>
          <div className="audit-table-wrap">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Data / Hora (Brasília)</th>
                  <th>Status</th>
                  <th>Erros / Avisos</th>
                  <th>Duração</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {historyItems.map((item) => {
                  const isSelected = item.id === selectedAuditId;
                  return (
                    <tr
                      key={item.id}
                      className={isSelected ? 'audit-row-selected' : ''}
                      data-testid={`audit-history-row-${item.id}`}
                    >
                      <td>#{item.id}</td>
                      <td>{formatBrtDateTime(item.created_at)}</td>
                      <td>
                        <span
                          className={`infra-status-pill ${
                            item.status === 'ok'
                              ? 'infra-pill-success'
                              : item.status === 'critical'
                                ? 'infra-pill-danger'
                                : 'infra-pill-warning'
                          }`}
                        >
                          {item.status === 'ok'
                            ? 'Saudável'
                            : item.status === 'critical'
                              ? 'Crítico'
                              : 'Atenção'}
                        </span>
                      </td>
                      <td>
                        {item.error_count} erro(s) / {item.warning_count} aviso(s)
                      </td>
                      <td>{item.duration_ms} ms</td>
                      <td>
                        <div className="audit-row-actions">
                          <button
                            type="button"
                            className="table-action-btn btn-secondary"
                            onClick={() => onSelectAudit(item)}
                            data-audit-ignore="true"
                            data-testid={`inspect-audit-btn-${item.id}`}
                          >
                            <Eye size={13} />
                            <span>Ver</span>
                          </button>
                          <button
                            type="button"
                            className="table-action-btn btn-danger"
                            onClick={() => onRequestDelete(item.id)}
                            data-audit-ignore="true"
                            data-testid={`delete-audit-btn-${item.id}`}
                          >
                            <Trash2 size={13} />
                            <span>Excluir</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="table-pagination-footer">
            <span>
              Página {page} de {totalPages} ({total} registro(s))
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className="pagination-btn"
                disabled={page <= 1}
                onClick={() => onChangePage(page - 1)}
                data-audit-ignore="true"
              >
                <ChevronLeft size={15} />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                className="pagination-btn"
                disabled={page >= totalPages}
                onClick={() => onChangePage(page + 1)}
                data-audit-ignore="true"
              >
                <span>Próxima</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
