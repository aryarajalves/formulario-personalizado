import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  Search,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  fetchHttpErrorsApi,
  deleteHttpErrorApi,
  bulkDeleteHttpErrorsApi,
  clearAllHttpErrorsApi,
} from './httpErrorsApi';
import HttpErrorDeleteConfirmModal from './HttpErrorDeleteConfirmModal';
import './HttpErrorsDashboard.css';

export const formatHttpErrorBrt = (isoString) => {
  if (!isoString) return '—';
  try {
    const raw = String(isoString).trim();
    const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`;
    return new Date(normalized).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
    });
  } catch {
    return String(isoString);
  }
};

const getStatusBadgeClass = (code) => {
  if (code >= 500) return 'http-badge-5xx';
  if (code === 429) return 'http-badge-429';
  return 'http-badge-4xx';
};

export default function HttpErrorsDashboard() {
  const { addToast } = useToast();

  const [data, setData] = useState({
    summary: { total: 0, count_5xx: 0, count_429: 0, count_4xx: 0 },
    items: [],
    total: 0,
    page: 1,
    limit: 20,
    total_pages: 1,
  });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [copied, setCopied] = useState(false);

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Sim, Excluir',
    action: null,
    loading: false,
  });

  const loadErrors = useCallback(
    async (targetPage = page, isRefresh = false) => {
      const token = localStorage.getItem('auth_token');
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetchHttpErrorsApi(
          { page: targetPage, limit: 20, search, statusFilter },
          token
        );
        setData(res);
        setSelectedIds([]);
      } catch (err) {
        addToast(err.message || 'Erro ao carregar erros HTTP.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, search, statusFilter, addToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadErrors(page, false);
    }, 180);
    return () => clearTimeout(timer);
  }, [page, search, statusFilter, loadErrors]);

  const pageItemIds = data.items.map((item) => item.id);
  const allSelected =
    pageItemIds.length > 0 && pageItemIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pageItemIds);
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyErrors = async () => {
    const itemsToCopy =
      selectedIds.length > 0
        ? data.items.filter((i) => selectedIds.includes(i.id))
        : data.items;

    const lines = [
      `=== ERROS HTTP CAPTURADOS (${itemsToCopy.length} exibido(s)) ===`,
      '',
      ...itemsToCopy.map(
        (item) =>
          `• [${formatHttpErrorBrt(item.created_at)}] HTTP ${item.status_code} | ${item.method} ${item.path} | IP: ${item.client_ip || '—'} (${item.duration_ms} ms)\n  Detalhe: ${item.detail || '—'}`
      ),
    ];

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(lines.join('\n'));
      }
      setCopied(true);
      addToast('Erros copiados para a área de transferência!', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      addToast('Não foi possível copiar os erros.', 'error');
    }
  };

  const closeConfirm = () => {
    setConfirmModal({
      isOpen: false,
      title: '',
      message: '',
      confirmLabel: 'Sim, Excluir',
      action: null,
      loading: false,
    });
  };

  const promptDeleteSingle = (item) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Erro HTTP',
      message: `Deseja excluir o registro HTTP ${item.status_code} em "${item.method} ${item.path}"?`,
      confirmLabel: 'Sim, Excluir',
      loading: false,
      action: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
          await deleteHttpErrorApi(item.id, localStorage.getItem('auth_token'));
          addToast('Registro de erro removido!', 'success');
          closeConfirm();
          loadErrors(page, true);
        } catch (err) {
          addToast(err.message || 'Erro ao excluir registro.', 'error');
          setConfirmModal((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  const promptBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Erros Selecionados',
      message: `Tem certeza que deseja excluir os ${selectedIds.length} erro(s) selecionado(s)?`,
      confirmLabel: 'Sim, Excluir',
      loading: false,
      action: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
          await bulkDeleteHttpErrorsApi(selectedIds, localStorage.getItem('auth_token'));
          addToast(`${selectedIds.length} erro(s) excluído(s)!`, 'success');
          closeConfirm();
          loadErrors(1, true);
          setPage(1);
        } catch (err) {
          addToast(err.message || 'Erro ao excluir selecionados.', 'error');
          setConfirmModal((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  const promptClearAll = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Limpar Todos os Erros HTTP',
      message: `Tem certeza que deseja apagar todos os ${data.summary.total} erro(s) registrados? Esta ação é irreversível.`,
      confirmLabel: 'Sim, Limpar Tudo',
      loading: false,
      action: async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
          await clearAllHttpErrorsApi(localStorage.getItem('auth_token'));
          addToast('Histórico de erros HTTP limpo com sucesso!', 'success');
          closeConfirm();
          setPage(1);
          loadErrors(1, true);
        } catch (err) {
          addToast(err.message || 'Erro ao limpar histórico.', 'error');
          setConfirmModal((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  return (
    <div className="http-errors-page" data-testid="http-errors-dashboard">
      <div className="infra-page-header" style={{ marginBottom: 4 }}>
        <div className="infra-header-left">
          <div className="infra-header-icon">
            <AlertCircle size={20} />
          </div>
          <div>
            <h2>Erros HTTP</h2>
            <p>
              Monitoramento automático de falhas 4xx, Rate Limit (429) e erros de servidor (5xx) em Horário de Brasília.
            </p>
          </div>
        </div>
      </div>

      {/* 4 Cards de Resumo */}
      <div className="http-summary-grid">
        <div className="http-stat-card" data-testid="http-stat-total">
          <span className="http-stat-label">Total de Erros Capturados</span>
          <strong className="http-stat-value value-dark">{data.summary.total}</strong>
        </div>
        <div className="http-stat-card" data-testid="http-stat-5xx">
          <span className="http-stat-label">Erros 5xx (Servidor)</span>
          <strong className="http-stat-value value-red">{data.summary.count_5xx}</strong>
        </div>
        <div className="http-stat-card" data-testid="http-stat-429">
          <span className="http-stat-label">Rate Limit (HTTP 429)</span>
          <strong className="http-stat-value value-orange">{data.summary.count_429}</strong>
        </div>
        <div className="http-stat-card" data-testid="http-stat-4xx">
          <span className="http-stat-label">Erros 4xx (Cliente)</span>
          <strong className="http-stat-value value-amber">{data.summary.count_4xx}</strong>
        </div>
      </div>

      {/* Barra de Seleção */}
      <div className="http-select-bar">
        <div className="http-select-left">
          <label className="http-select-all-pill">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              disabled={pageItemIds.length === 0}
              data-testid="http-select-all-checkbox"
            />
            <span>Selecionar Todos</span>
          </label>
          {selectedIds.length > 0 && (
            <button
              type="button"
              className="http-btn-danger-outline"
              onClick={promptBulkDelete}
              data-audit-ignore="true"
              data-testid="http-bulk-delete-btn"
            >
              <Trash2 size={14} />
              <span>Excluir Selecionados ({selectedIds.length})</span>
            </button>
          )}
        </div>
        <span className="http-total-counter">{data.total} erros registrados</span>
      </div>

      {/* Card Tabela + Toolbar */}
      <div className="http-table-card">
        <div className="http-toolbar">
          <div className="http-toolbar-left">
            <div className="http-search-wrap">
              <Search size={15} className="http-search-icon" />
              <input
                type="text"
                name="http_errors_search_query"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                placeholder="Buscar rota, mensagem ou IP..."
                className="http-search-input"
                data-testid="http-errors-search-input"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="http-status-select"
              data-testid="http-status-filter-select"
            >
              <option value="all">Todos os status</option>
              <option value="5xx">Erros 5xx (Servidor)</option>
              <option value="429">Rate Limit (HTTP 429)</option>
              <option value="4xx">Erros 4xx (Cliente)</option>
              <option value="400">HTTP 400</option>
              <option value="401">HTTP 401</option>
              <option value="403">HTTP 403</option>
              <option value="404">HTTP 404</option>
              <option value="422">HTTP 422</option>
            </select>
          </div>

          <div className="http-toolbar-right">
            <button
              type="button"
              className="http-btn-blue-outline"
              onClick={handleCopyErrors}
              disabled={data.items.length === 0}
              data-audit-ignore="true"
              data-testid="copy-http-errors-btn"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Copiado!' : 'Copiar Erros'}</span>
            </button>

            <button
              type="button"
              className="http-btn-neutral"
              onClick={() => loadErrors(page, true)}
              disabled={refreshing}
              data-audit-ignore="true"
              data-testid="refresh-http-errors-btn"
            >
              <RefreshCw size={14} className={refreshing ? 'infra-spin' : ''} />
              <span>Atualizar</span>
            </button>

            <button
              type="button"
              className="http-btn-danger-outline"
              onClick={promptClearAll}
              disabled={data.summary.total === 0}
              data-audit-ignore="true"
              data-testid="clear-http-errors-btn"
            >
              <Trash2 size={14} />
              <span>Limpar Erros</span>
            </button>
          </div>
        </div>

        <div className="audit-table-wrap">
          <table className="http-table">
            <thead>
              <tr>
                <th style={{ width: 38 }}></th>
                <th>DATA / HORÁRIO (BRT)</th>
                <th>STATUS</th>
                <th>ROTA</th>
                <th>MENSAGEM / DETALHE</th>
                <th>IP / TEMPO</th>
                <th style={{ width: 64, textAlign: 'center' }}>AÇÃO</th>
              </tr>
            </thead>
            <tbody>
              {loading && data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="http-empty-cell">
                    Carregando registros de erros HTTP...
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="http-empty-cell">
                    Nenhum erro HTTP encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} data-testid={`http-error-row-${item.id}`}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelectOne(item.id)}
                        data-testid={`http-error-checkbox-${item.id}`}
                      />
                    </td>
                    <td className="http-date-cell">{formatHttpErrorBrt(item.created_at)}</td>
                    <td>
                      <span className={`http-status-badge ${getStatusBadgeClass(item.status_code)}`}>
                        HTTP {item.status_code}
                      </span>
                    </td>
                    <td className="http-route-cell">
                      <strong>{item.method}</strong> {item.path}
                    </td>
                    <td className="http-detail-cell">{item.detail || '—'}</td>
                    <td className="http-ip-cell">
                      <div>{item.client_ip || '—'}</div>
                      <span>{item.duration_ms} ms</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="http-row-delete-btn"
                        title="Excluir erro"
                        onClick={() => promptDeleteSingle(item)}
                        data-audit-ignore="true"
                        data-testid={`delete-http-error-btn-${item.id}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="table-pagination-footer">
          <span>
            Página {data.page} de {data.total_pages} ({data.total} registro(s))
          </span>
          <div className="pagination-controls">
            <button
              type="button"
              className="pagination-btn"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              data-audit-ignore="true"
            >
              <ChevronLeft size={15} />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              className="pagination-btn"
              disabled={page >= data.total_pages}
              onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
              data-audit-ignore="true"
            >
              <span>Próxima</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      <HttpErrorDeleteConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        loading={confirmModal.loading}
        onConfirm={confirmModal.action}
        onCancel={closeConfirm}
      />
    </div>
  );
}
