import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ShieldCheck, Play, Activity, AlertCircle, Clock, Database } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  runBackendAuditApi,
  attachUiAuditApi,
  fetchAuditHistoryApi,
  deleteAuditRecordApi,
} from './systemAuditApi';
import { runBackgroundUiAudit } from './uiAuditRunner';
import AuditProgressModal from './AuditProgressModal';
import AuditDeleteConfirmModal from './AuditDeleteConfirmModal';
import UiAuditResultsSection from './UiAuditResultsSection';
import AuditDetailsSections from './AuditDetailsSections';
import AuditHistorySection from './AuditHistorySection';
import './SystemAuditDashboard.css';

export default function SystemAuditDashboard({ onNavigateToForms }) {
  const [historyData, setHistoryData] = useState({ items: [], total: 0, page: 1, total_pages: 1 });
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState(1);
  const [stageLabel, setStageLabel] = useState('Executando auditoria de backend...');
  const [progressPercent, setProgressPercent] = useState(15);
  const [liveSections, setLiveSections] = useState([]);

  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const topRef = useRef(null);
  const issuesRef = useRef(null);
  const { addToast } = useToast();

  const loadHistory = useCallback(
    async (page = 1, keepSelected = false) => {
      const token = localStorage.getItem('auth_token');
      setLoadingHistory(true);
      try {
        const res = await fetchAuditHistoryApi(page, 10, token);
        setHistoryData(res);
        if (!keepSelected) {
          setSelectedAudit((prev) => prev || res.items?.[0] || null);
        }
      } catch (err) {
        addToast(err.message || 'Erro ao carregar histórico de auditoria.', 'error');
      } finally {
        setLoadingHistory(false);
      }
    },
    [addToast]
  );

  useEffect(() => {
    loadHistory(1, false);
  }, [loadHistory]);

  const handleRunAudit = async () => {
    const token = localStorage.getItem('auth_token');
    setRunning(true);
    setStage(1);
    setStageLabel('Analisando banco de dados, SQL Profiler e integrações...');
    setProgressPercent(20);
    setLiveSections([]);

    try {
      const backendAudit = await runBackendAuditApi(token);
      setStage(2);
      setStageLabel('Varrendo telas e botões em segundo plano...');
      setProgressPercent(40);

      let finalAudit = backendAudit;
      try {
        const uiReport = await runBackgroundUiAudit({
          onProgress: ({ sectionResult, completed, total }) => {
            setLiveSections((prev) => [...prev, sectionResult]);
            const pct = 40 + Math.round((completed / Math.max(1, total)) * 45);
            setProgressPercent(Math.min(88, pct));
          },
        });

        setStage(3);
        setStageLabel('Consolidando e salvando relatório final...');
        setProgressPercent(95);

        finalAudit = await attachUiAuditApi(backendAudit.id, uiReport, token);
      } catch (uiErr) {
        addToast(`Auditoria de backend concluída; varredura de UI falhou: ${uiErr.message}`, 'error');
      }

      setProgressPercent(100);
      setSelectedAudit(finalAudit);
      await loadHistory(1, true);
      addToast('Auditoria de plataforma concluída!', 'success');

      if ((finalAudit.error_count || 0) > 0 && issuesRef.current?.scrollIntoView) {
        setTimeout(() => {
          issuesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
      }
    } catch (err) {
      addToast(err.message || 'Falha ao executar auditoria.', 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    const token = localStorage.getItem('auth_token');
    setDeleting(true);
    try {
      await deleteAuditRecordApi(deleteTargetId, token);
      addToast('Registro de auditoria excluído com sucesso!', 'success');
      if (selectedAudit?.id === deleteTargetId) {
        setSelectedAudit(null);
      }
      setDeleteTargetId(null);
      await loadHistory(historyData.page || 1, false);
    } catch (err) {
      addToast(err.message || 'Erro ao excluir registro.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="audit-page" ref={topRef} data-testid="system-audit-dashboard">
      <div className="infra-page-header">
        <div className="infra-header-left">
          <div className="infra-header-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h2>Auditoria de Plataforma</h2>
            <p>
              Validação completa de saúde do banco, Profiler SQL, integrações e varredura dinâmica de telas e botões.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="primary-btn"
          onClick={handleRunAudit}
          disabled={running}
          data-audit-ignore="true"
          data-testid="run-system-audit-btn"
        >
          <Play size={16} />
          <span>{running ? 'Auditando...' : 'Executar Auditoria Completa'}</span>
        </button>
      </div>

      {selectedAudit ? (
        <>
          {/* Cards de Resumo */}
          <div className="audit-summary-grid">
            <div className="infra-card">
              <div className="infra-card-header">
                <span className="infra-card-title">
                  <Activity size={16} className="infra-icon-blue" /> Status Geral
                </span>
                <span
                  className={`infra-status-pill ${
                    selectedAudit.status === 'ok'
                      ? 'infra-pill-success'
                      : selectedAudit.status === 'critical'
                        ? 'infra-pill-danger'
                        : 'infra-pill-warning'
                  }`}
                >
                  {selectedAudit.status === 'ok'
                    ? 'Saudável'
                    : selectedAudit.status === 'critical'
                      ? 'Crítico'
                      : 'Atenção'}
                </span>
              </div>
              <div className="infra-metric-primary">
                <strong>#{selectedAudit.id}</strong>
                <span className="infra-metric-sub">Execução selecionada</span>
              </div>
            </div>

            <div className="infra-card">
              <div className="infra-card-header">
                <span className="infra-card-title">
                  <AlertCircle size={16} className="infra-icon-amber" /> Problemas
                </span>
              </div>
              <div className="infra-metric-primary">
                <strong>{selectedAudit.error_count}</strong>
                <span className="infra-metric-sub">
                  erro(s) • {selectedAudit.warning_count} aviso(s)
                </span>
              </div>
            </div>

            <div className="infra-card">
              <div className="infra-card-header">
                <span className="infra-card-title">
                  <Database size={16} className="infra-icon-purple" /> SQL Médio
                </span>
              </div>
              <div className="infra-metric-primary">
                <strong>{selectedAudit.avg_db_query_ms} ms</strong>
                <span className="infra-metric-sub">
                  máx {selectedAudit.max_db_query_ms} ms ({selectedAudit.total_sql_queries} queries)
                </span>
              </div>
            </div>

            <div className="infra-card">
              <div className="infra-card-header">
                <span className="infra-card-title">
                  <Clock size={16} className="infra-icon-green" /> Duração Total
                </span>
              </div>
              <div className="infra-metric-primary">
                <strong>{(selectedAudit.duration_ms / 1000).toFixed(2)}s</strong>
                <span className="infra-metric-sub">({selectedAudit.duration_ms} ms)</span>
              </div>
            </div>
          </div>

          <UiAuditResultsSection audit={selectedAudit} onToast={addToast} />

          <AuditDetailsSections
            audit={selectedAudit}
            issuesRef={issuesRef}
            onToast={addToast}
            onOpenFormEntity={onNavigateToForms}
          />
        </>
      ) : (
        <div className="audit-card audit-empty-box">
          {loadingHistory
            ? 'Carregando histórico de auditorias...'
            : 'Nenhuma auditoria executada ainda. Clique em "Executar Auditoria Completa" para validar toda a plataforma.'}
        </div>
      )}

      <AuditHistorySection
        historyItems={historyData.items || []}
        selectedAuditId={selectedAudit?.id}
        page={historyData.page || 1}
        totalPages={historyData.total_pages || 1}
        total={historyData.total || 0}
        onSelectAudit={(item) => {
          setSelectedAudit(item);
          addToast(`Exibindo relatório da auditoria #${item.id}.`, 'info');
          topRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }}
        onRequestDelete={(id) => setDeleteTargetId(id)}
        onChangePage={(nextPage) => loadHistory(nextPage, true)}
      />

      <AuditProgressModal
        isOpen={running}
        stage={stage}
        stageLabel={stageLabel}
        progressPercent={progressPercent}
        testedSections={liveSections}
      />

      <AuditDeleteConfirmModal
        isOpen={Boolean(deleteTargetId)}
        auditId={deleteTargetId}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
}
