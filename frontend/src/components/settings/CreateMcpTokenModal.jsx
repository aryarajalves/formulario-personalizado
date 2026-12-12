import React, { useState, useEffect, useMemo } from 'react';
import { X, KeyRound, Copy, Check, ShieldAlert } from 'lucide-react';

export default function CreateMcpTokenModal({
  isOpen,
  toolsCatalog = [],
  creating,
  createdToken,
  onSubmit,
  onClose,
  onToast,
}) {
  const [name, setName] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('');
  const [selectedScopes, setSelectedScopes] = useState([]);
  const [copiedToken, setCopiedToken] = useState(false);
  const [localError, setLocalError] = useState('');

  const groupedTools = useMemo(() => {
    const groups = [];
    const byKey = {};
    toolsCatalog.forEach((tool) => {
      if (!byKey[tool.group]) {
        byKey[tool.group] = {
          key: tool.group,
          label: tool.group_label,
          tools: [],
        };
        groups.push(byKey[tool.group]);
      }
      byKey[tool.group].tools.push(tool);
    });
    return groups;
  }, [toolsCatalog]);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setExpiresInDays('');
    setSelectedScopes([]);
    setCopiedToken(false);
    setLocalError('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !creating) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, creating, onClose]);

  if (!isOpen) return null;

  const toggleScope = (toolName) => {
    setSelectedScopes((prev) =>
      prev.includes(toolName) ? prev.filter((item) => item !== toolName) : [...prev, toolName]
    );
  };

  const toggleGroup = (groupTools) => {
    const names = groupTools.map((t) => t.name);
    const allSelected = names.every((n) => selectedScopes.includes(n));
    if (allSelected) {
      setSelectedScopes((prev) => prev.filter((n) => !names.includes(n)));
    } else {
      setSelectedScopes((prev) => Array.from(new Set([...prev, ...names])));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (name.trim().length < 2) {
      setLocalError('Informe um nome para o token (mínimo 2 caracteres).');
      return;
    }
    if (selectedScopes.length === 0) {
      setLocalError('Selecione pelo menos uma ferramenta (endpoint) que este token poderá usar.');
      return;
    }
    await onSubmit({
      name: name.trim(),
      scopes: selectedScopes,
      expires_in_days: expiresInDays ? Number(expiresInDays) : null,
    });
  };

  const handleCopyPlainToken = async () => {
    if (!createdToken?.plain_token) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(createdToken.plain_token);
      }
      setCopiedToken(true);
      onToast?.('Token copiado! Guarde-o em local seguro.', 'success');
      setTimeout(() => setCopiedToken(false), 2500);
    } catch {
      onToast?.('Não foi possível copiar o token.', 'error');
    }
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mcp-token-modal-title"
      data-testid="create-mcp-token-modal-overlay"
    >
      <div
        className="modal-content mcp-token-modal-content"
        data-testid="create-mcp-token-modal-content"
      >
        <div className="modal-header">
          <h3 id="mcp-token-modal-title">
            {createdToken ? 'Token MCP Criado com Sucesso' : 'Gerar Token de Acesso MCP'}
          </h3>
          <button
            type="button"
            className="close-modal-btn"
            onClick={onClose}
            disabled={creating}
            data-testid="close-mcp-token-modal-btn"
          >
            <X size={18} />
          </button>
        </div>

        {createdToken ? (
          <div className="mcp-created-token-view" data-testid="mcp-created-token-view">
            <div className="mcp-once-warning">
              <ShieldAlert size={18} />
              <span>
                Copie este token agora. Por segurança, o valor completo <strong>nunca mais será exibido</strong>.
              </span>
            </div>

            <div className="mcp-copy-field-row">
              <input
                type="text"
                readOnly
                value={createdToken.plain_token}
                className="mcp-mono-input"
                data-testid="mcp-plain-token-input"
              />
              <button
                type="button"
                className="mcp-copy-btn"
                onClick={handleCopyPlainToken}
                data-testid="copy-mcp-plain-token-btn"
              >
                {copiedToken ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedToken ? 'Copiado!' : 'Copiar'}</span>
              </button>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="primary-btn"
                onClick={onClose}
                data-testid="finish-mcp-token-btn"
              >
                Concluir
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="modal-form" autoComplete="off" data-testid="mcp-token-form">
            {localError && <div className="auth-error-banner">{localError}</div>}

            <div className="mcp-modal-top-fields">
              <div className="form-group">
                <label htmlFor="mcp-token-name">Nome do Token</label>
                <input
                  id="mcp-token-name"
                  name="mcp_access_token_label"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="off"
                  data-lpignore="true"
                  data-form-type="other"
                  placeholder="Ex.: OpenBot Produção"
                  maxLength={120}
                  required
                  disabled={creating}
                  data-testid="mcp-token-name-input"
                />
              </div>

              <div className="form-group">
                <label htmlFor="mcp-token-expiry">Validade</label>
                <select
                  id="mcp-token-expiry"
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                  disabled={creating}
                  data-testid="mcp-token-expiry-select"
                >
                  <option value="">Sem expiração</option>
                  <option value="7">7 dias</option>
                  <option value="30">30 dias</option>
                  <option value="90">90 dias</option>
                  <option value="365">1 ano</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>
                Ferramentas / Endpoints permitidos ({selectedScopes.length} selecionada(s))
              </label>
              <div className="mcp-scopes-container">
                {groupedTools.map((group) => {
                  const allChecked = group.tools.every((t) => selectedScopes.includes(t.name));
                  return (
                    <div key={group.key} className="mcp-scope-group">
                      <div className="mcp-scope-group-header">
                        <strong>{group.label}</strong>
                        <button
                          type="button"
                          className="mcp-group-toggle-btn"
                          onClick={() => toggleGroup(group.tools)}
                          data-testid={`mcp-toggle-group-${group.key}`}
                        >
                          {allChecked ? 'Desmarcar grupo' : 'Marcar grupo'}
                        </button>
                      </div>
                      <div className="mcp-scope-items">
                        {group.tools.map((tool) => (
                          <label key={tool.name} className="mcp-scope-checkbox">
                            <input
                              type="checkbox"
                              checked={selectedScopes.includes(tool.name)}
                              onChange={() => toggleScope(tool.name)}
                              data-testid={`mcp-scope-${tool.name}`}
                            />
                            <div>
                              <span className="mcp-scope-title">{tool.label}</span>
                              <span className="mcp-scope-desc">{tool.description}</span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="cancel-btn"
                onClick={onClose}
                disabled={creating}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="primary-btn"
                disabled={creating}
                data-testid="submit-create-mcp-token-btn"
              >
                <KeyRound size={15} />
                <span>{creating ? 'Gerando...' : 'Gerar Token'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
