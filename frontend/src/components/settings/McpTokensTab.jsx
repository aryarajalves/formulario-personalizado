import React, { useState, useEffect, useCallback } from 'react';
import { Plug, Copy, Check, Plus, KeyRound, Trash2 } from 'lucide-react';
import { useBranding } from '../../context/BrandingContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchMcpInfoApi,
  fetchMcpTokensApi,
  createMcpTokenApi,
  deleteMcpTokenApi,
} from './mcpTokensApi';
import CreateMcpTokenModal from './CreateMcpTokenModal';
import RevokeMcpTokenModal from './RevokeMcpTokenModal';
import './McpTokensTab.css';

const formatBrtDate = (isoString) => {
  if (!isoString) return 'Nunca';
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

export default function McpTokensTab() {
  const { branding } = useBranding();
  const { addToast } = useToast();

  const [info, setInfo] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState('');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState(null);

  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);

  const loadData = useCallback(async () => {
    const authToken = localStorage.getItem('auth_token');
    setLoading(true);
    try {
      const [infoRes, tokensRes] = await Promise.all([
        fetchMcpInfoApi(authToken),
        fetchMcpTokensApi(authToken),
      ]);
      setInfo(infoRes);
      setTokens(tokensRes);
    } catch (err) {
      addToast(err.message || 'Erro ao carregar dados do MCP.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopy = async (key, value) => {
    if (!value) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
      setCopiedKey(key);
      addToast('Copiado para a área de transferência!', 'success');
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      addToast('Não foi possível copiar.', 'error');
    }
  };

  const handleCreateToken = async (payload) => {
    const authToken = localStorage.getItem('auth_token');
    setCreating(true);
    try {
      const created = await createMcpTokenApi(payload, authToken);
      setNewlyCreatedToken(created);
      addToast(`Token "${created.name}" gerado com sucesso!`, 'success');
      loadData();
    } catch (err) {
      addToast(err.message || 'Erro ao gerar token MCP.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    const authToken = localStorage.getItem('auth_token');
    setRevoking(true);
    try {
      await deleteMcpTokenApi(revokeTarget.id, authToken);
      addToast(`Token "${revokeTarget.name}" revogado com sucesso!`, 'success');
      setRevokeTarget(null);
      loadData();
    } catch (err) {
      addToast(err.message || 'Erro ao revogar token MCP.', 'error');
    } finally {
      setRevoking(false);
    }
  };

  const appName = branding?.app_name || 'Formulario';
  const mcpUrl = info?.mcp_url || `${window.location.origin}/mcp`;

  return (
    <div className="mcp-tab-content" data-testid="mcp-tokens-tab">
      {/* Card Conexão MCP */}
      <div className="wl-card" data-testid="mcp-connection-card">
        <div className="wl-card-header">
          <Plug size={18} className="infra-icon-blue" />
          <div>
            <h3>Conexão MCP</h3>
            <p>
              Use estes dados para conectar o <strong>{appName}</strong> a um cliente MCP (ex.: OpenBot, Claude, n8n).
              Transporte: <strong>Streamable HTTP</strong>. O login via app (OAuth) não é necessário e pode ficar em branco.
            </p>
          </div>
        </div>

        <div className="mcp-field-block">
          <label className="mcp-field-label">URL do servidor MCP</label>
          <div className="mcp-copy-field-row">
            <input
              type="text"
              readOnly
              value={mcpUrl}
              className="mcp-mono-input"
              data-testid="mcp-server-url-input"
            />
            <button
              type="button"
              className="mcp-copy-btn"
              onClick={() => handleCopy('url', mcpUrl)}
              data-audit-ignore="true"
              data-testid="copy-mcp-url-btn"
            >
              {copiedKey === 'url' ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedKey === 'url' ? 'Copiado!' : 'Copiar'}</span>
            </button>
          </div>
        </div>

        <div className="mcp-headers-grid">
          <div className="mcp-field-block">
            <label className="mcp-field-label">Cabeçalho (chave)</label>
            <div className="mcp-copy-field-row">
              <input
                type="text"
                readOnly
                value={info?.header_key || 'Authorization'}
                className="mcp-mono-input"
                data-testid="mcp-header-key-input"
              />
              <button
                type="button"
                className="mcp-copy-btn"
                onClick={() => handleCopy('header', info?.header_key || 'Authorization')}
                data-audit-ignore="true"
                data-testid="copy-mcp-header-key-btn"
              >
                {copiedKey === 'header' ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedKey === 'header' ? 'Copiado!' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          <div className="mcp-field-block">
            <label className="mcp-field-label">Cabeçalho (valor)</label>
            <input
              type="text"
              readOnly
              value={info?.header_value_example || 'Bearer <seu token form_...>'}
              className="mcp-mono-input mcp-mono-placeholder"
              data-testid="mcp-header-value-input"
            />
          </div>
        </div>

        {info && !info.public_app_url_configured && (
          <div className="mcp-public-url-warning" data-testid="mcp-public-url-warning">
            A variável <strong>PUBLIC_APP_URL</strong> não está configurada no servidor. O MCP funciona normalmente,
            mas as ferramentas de link de convite, redefinição de senha e formulários públicos não conseguem montar links completos.
          </div>
        )}
      </div>

      {/* Card Tokens de acesso */}
      <div className="wl-card" data-testid="mcp-tokens-list-card">
        <div className="mcp-tokens-header">
          <div>
            <h3>Tokens de acesso</h3>
            <p>Cada token tem seus próprios escopos e pode ter validade. O valor completo só aparece uma vez, na criação.</p>
          </div>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setNewlyCreatedToken(null);
              setCreateModalOpen(true);
            }}
            data-audit-ignore="true"
            data-testid="open-create-mcp-token-btn"
          >
            <Plus size={16} />
            <span>Gerar token</span>
          </button>
        </div>

        {loading ? (
          <div className="mcp-empty-state">Carregando tokens de acesso...</div>
        ) : tokens.length === 0 ? (
          <div className="mcp-empty-state" data-testid="mcp-tokens-empty">
            <KeyRound size={28} className="mcp-empty-icon" />
            <span>Nenhum token de acesso gerado ainda.</span>
          </div>
        ) : (
          <div className="audit-table-wrap">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Prefixo</th>
                  <th>Escopos</th>
                  <th>Validade</th>
                  <th>Último Uso</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((tok) => (
                  <tr key={tok.id} data-testid={`mcp-token-row-${tok.id}`}>
                    <td className="font-semibold">{tok.name}</td>
                    <td>
                      <code className="mcp-prefix-badge">{tok.token_prefix}</code>
                    </td>
                    <td>{tok.scopes.length} ferramenta(s)</td>
                    <td>{tok.expires_at ? formatBrtDate(tok.expires_at) : 'Sem expiração'}</td>
                    <td>{formatBrtDate(tok.last_used_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="table-action-btn btn-danger"
                        onClick={() => setRevokeTarget(tok)}
                        data-audit-ignore="true"
                        data-testid={`revoke-mcp-token-btn-${tok.id}`}
                      >
                        <Trash2 size={13} />
                        <span>Revogar</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateMcpTokenModal
        isOpen={createModalOpen}
        toolsCatalog={info?.tools_catalog || []}
        creating={creating}
        createdToken={newlyCreatedToken}
        onSubmit={handleCreateToken}
        onClose={() => {
          setCreateModalOpen(false);
          setNewlyCreatedToken(null);
        }}
        onToast={addToast}
      />

      <RevokeMcpTokenModal
        isOpen={Boolean(revokeTarget)}
        tokenName={revokeTarget?.name || ''}
        loading={revoking}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
