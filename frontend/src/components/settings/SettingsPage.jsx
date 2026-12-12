import React, { useState } from 'react';
import { Settings, Plug, Palette } from 'lucide-react';
import McpTokensTab from './McpTokensTab';
import WhiteLabelSettings from './WhiteLabelSettings';
import './McpTokensTab.css';

export default function SettingsPage({ currentUser }) {
  const isSuperAdmin = currentUser?.role === 'superadmin';
  const [activeSubTab, setActiveSubTab] = useState(isSuperAdmin ? 'mcp' : 'whitelabel');

  return (
    <div className="wl-page" data-testid="settings-page">
      <div className="infra-page-header" style={{ marginBottom: 4 }}>
        <div className="infra-header-left">
          <div className="infra-header-icon">
            <Settings size={20} />
          </div>
          <div>
            <h2>Configuração</h2>
            <p>
              {isSuperAdmin
                ? 'Conecte a plataforma a assistentes de IA via MCP (Model Context Protocol), gerencie tokens e personalize a identidade visual.'
                : 'Personalize o nome do sistema, a logo (favicon) e a imagem da tela de login.'}
            </p>
          </div>
        </div>
      </div>

      <div className="settings-underline-tabs">
        {isSuperAdmin && (
          <button
            type="button"
            className={`sub-tab-btn settings-tab-item ${activeSubTab === 'mcp' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('mcp')}
            data-testid="settings-tab-mcp"
          >
            <Plug size={15} />
            <span>MCP &amp; Tokens</span>
          </button>
        )}
        <button
          type="button"
          className={`sub-tab-btn settings-tab-item ${activeSubTab === 'whitelabel' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('whitelabel')}
          data-testid="settings-tab-whitelabel"
        >
          <Palette size={15} />
          <span>White Label</span>
        </button>
      </div>

      {activeSubTab === 'mcp' && isSuperAdmin ? (
        <McpTokensTab />
      ) : (
        <WhiteLabelSettings embedded={true} />
      )}
    </div>
  );
}
