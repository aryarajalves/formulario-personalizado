import React, { useEffect } from 'react';
import { Trash2 } from 'lucide-react';

export default function RevokeMcpTokenModal({
  isOpen,
  tokenName,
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
      aria-labelledby="revoke-mcp-token-title"
      data-testid="revoke-mcp-token-modal-overlay"
    >
      <div className="modal-content confirm-delete-modal" data-testid="revoke-mcp-token-modal-content">
        <div className="confirm-delete-icon-wrapper">
          <Trash2 size={28} />
        </div>
        <h3 id="revoke-mcp-token-title" className="confirm-delete-title">
          Revogar Token MCP
        </h3>
        <p className="confirm-delete-message">
          Tem certeza que deseja revogar o token <strong>&quot;{tokenName}&quot;</strong>? Clientes MCP que o utilizam perderão o acesso imediatamente.
        </p>
        <div className="confirm-delete-actions">
          <button
            type="button"
            className="cancel-btn"
            onClick={onCancel}
            disabled={loading}
            data-audit-ignore="true"
            data-testid="revoke-mcp-cancel-btn"
          >
            Cancelar
          </button>
          <button
            type="button"
            className="confirm-danger-btn"
            onClick={onConfirm}
            disabled={loading}
            data-audit-ignore="true"
            data-testid="revoke-mcp-confirm-btn"
          >
            <Trash2 size={15} />
            <span>{loading ? 'Revogando...' : 'Sim, Revogar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
