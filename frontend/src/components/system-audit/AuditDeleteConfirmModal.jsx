import React, { useEffect } from 'react';
import { Trash2 } from 'lucide-react';

export default function AuditDeleteConfirmModal({
  isOpen,
  auditId,
  loading,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-delete-title"
      data-testid="audit-delete-modal-overlay"
    >
      <div className="modal-content confirm-delete-modal" data-testid="audit-delete-modal-content">
        <div className="confirm-delete-icon-wrapper">
          <Trash2 size={28} />
        </div>
        <h3 id="audit-delete-title" className="confirm-delete-title">
          Excluir Registro de Auditoria
        </h3>
        <p className="confirm-delete-message">
          Tem certeza que deseja excluir o registro de auditoria <strong>#{auditId}</strong>? Esta ação não pode ser desfeita.
        </p>
        <div className="confirm-delete-actions">
          <button
            type="button"
            className="cancel-btn"
            onClick={onCancel}
            disabled={loading}
            data-audit-ignore="true"
            data-testid="audit-delete-cancel-btn"
          >
            Cancelar
          </button>
          <button
            type="button"
            className="confirm-danger-btn"
            onClick={onConfirm}
            disabled={loading}
            data-audit-ignore="true"
            data-testid="audit-delete-confirm-btn"
          >
            <Trash2 size={15} />
            <span>{loading ? 'Excluindo...' : 'Sim, Excluir'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
