import React, { useEffect } from 'react';
import { Trash2 } from 'lucide-react';

export default function HttpErrorDeleteConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Sim, Excluir',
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
      aria-labelledby="http-error-delete-title"
      data-testid="http-error-delete-modal-overlay"
    >
      <div className="modal-content confirm-delete-modal" data-testid="http-error-delete-modal-content">
        <div className="confirm-delete-icon-wrapper">
          <Trash2 size={28} />
        </div>
        <h3 id="http-error-delete-title" className="confirm-delete-title">
          {title}
        </h3>
        <p className="confirm-delete-message">{message}</p>
        <div className="confirm-delete-actions">
          <button
            type="button"
            className="cancel-btn"
            onClick={onCancel}
            disabled={loading}
            data-audit-ignore="true"
            data-testid="http-error-delete-cancel-btn"
          >
            Cancelar
          </button>
          <button
            type="button"
            className="confirm-danger-btn"
            onClick={onConfirm}
            disabled={loading}
            data-audit-ignore="true"
            data-testid="http-error-delete-confirm-btn"
          >
            <Trash2 size={15} />
            <span>{loading ? 'Excluindo...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
