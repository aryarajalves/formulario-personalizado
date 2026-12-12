import React, { useState, useEffect, useRef } from 'react';
import { Settings, Upload, RotateCcw, Save, Image as ImageIcon, Type } from 'lucide-react';
import defaultLoginBanner from '../../assets/login-banner-3d.jpg';
import { useBranding } from '../../context/BrandingContext';
import { useToast } from '../../context/ToastContext';
import {
  updateBrandingNameApi,
  uploadBrandingLogoApi,
  resetBrandingLogoApi,
  uploadBrandingLoginImageApi,
  resetBrandingLoginImageApi,
} from './brandingApi';
import './WhiteLabelSettings.css';

export default function WhiteLabelSettings({ embedded = false }) {
  const { branding, setBrandingState } = useBranding();
  const { addToast } = useToast();

  const [appName, setAppName] = useState(branding?.app_name || 'Formulario');
  const [savingName, setSavingName] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLoginImg, setUploadingLoginImg] = useState(false);

  const logoInputRef = useRef(null);
  const loginImgInputRef = useRef(null);

  useEffect(() => {
    setAppName(branding?.app_name || 'Formulario');
  }, [branding?.app_name]);

  const handleSaveName = async (e) => {
    e.preventDefault();
    const cleaned = appName.trim();
    if (cleaned.length < 2) {
      addToast('O nome do projeto deve ter no mínimo 2 caracteres.', 'error');
      return;
    }
    const token = localStorage.getItem('auth_token');
    setSavingName(true);
    try {
      const updated = await updateBrandingNameApi(cleaned, token);
      setBrandingState(updated);
      addToast('Nome do projeto atualizado com sucesso!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao salvar nome do projeto.', 'error');
    } finally {
      setSavingName(false);
    }
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const token = localStorage.getItem('auth_token');
    setUploadingLogo(true);
    try {
      const updated = await uploadBrandingLogoApi(file, token);
      setBrandingState(updated);
      addToast('Logo e favicon atualizados com sucesso!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao enviar logo.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleResetLogo = async () => {
    const token = localStorage.getItem('auth_token');
    setUploadingLogo(true);
    try {
      const updated = await resetBrandingLogoApi(token);
      setBrandingState(updated);
      addToast('Logo restaurada para o padrão!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao restaurar logo.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleLoginImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const token = localStorage.getItem('auth_token');
    setUploadingLoginImg(true);
    try {
      const updated = await uploadBrandingLoginImageApi(file, token);
      setBrandingState(updated);
      addToast('Imagem da tela de login atualizada com sucesso!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao enviar imagem de login.', 'error');
    } finally {
      setUploadingLoginImg(false);
    }
  };

  const handleResetLoginImage = async () => {
    const token = localStorage.getItem('auth_token');
    setUploadingLoginImg(true);
    try {
      const updated = await resetBrandingLoginImageApi(token);
      setBrandingState(updated);
      addToast('Imagem da tela de login restaurada para o padrão!', 'success');
    } catch (err) {
      addToast(err.message || 'Erro ao restaurar imagem de login.', 'error');
    } finally {
      setUploadingLoginImg(false);
    }
  };

  const previewBanner = branding?.login_image_url || defaultLoginBanner;

  return (
    <div className={embedded ? 'mcp-tab-content' : 'wl-page'} data-testid="white-label-settings-page">
      {!embedded && (
        <div className="infra-page-header">
          <div className="infra-header-left">
            <div className="infra-header-icon">
              <Settings size={20} />
            </div>
            <div>
              <h2>Configurações — White Label</h2>
              <p>
                Personalize o nome do sistema, a logo (aplicada também como favicon) e a imagem da tela de login.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Card 1: Nome do Projeto */}
      <form
        onSubmit={handleSaveName}
        className="wl-card"
        autoComplete="off"
        data-testid="wl-name-form"
      >
        <div className="wl-card-header">
          <Type size={18} className="infra-icon-blue" />
          <div>
            <h3>Nome do Projeto</h3>
            <p>Exibido na barra lateral, na tela de login e no título da aba do navegador.</p>
          </div>
        </div>

        <div className="wl-name-row">
          <input
            type="text"
            name="wl_brand_project_name"
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            maxLength={80}
            autoComplete="off"
            data-lpignore="true"
            data-form-type="other"
            placeholder="Ex.: Minha Marca Forms"
            className="wl-text-input"
            disabled={savingName}
            data-testid="wl-app-name-input"
          />
          <button
            type="submit"
            className="primary-btn"
            disabled={savingName}
            data-testid="wl-save-name-btn"
          >
            <Save size={16} />
            <span>{savingName ? 'Salvando...' : 'Salvar Nome'}</span>
          </button>
        </div>
      </form>

      <div className="wl-grid-2">
        {/* Card 2: Logo & Favicon */}
        <div className="wl-card" data-testid="wl-logo-card">
          <div className="wl-card-header">
            <ImageIcon size={18} className="infra-icon-blue" />
            <div>
              <h3>Logo &amp; Favicon</h3>
              <p>Substitui o ícone à esquerda do nome na barra lateral, no login e o favicon da aba (PNG, JPG ou WEBP até 2 MB).</p>
            </div>
          </div>

          <div className="wl-logo-preview-box">
            <div className="wl-sidebar-preview-chip">
              {branding?.logo_url ? (
                <img
                  src={branding.logo_url}
                  alt="Logo atual"
                  className="wl-logo-preview-img"
                  data-testid="wl-logo-preview-img"
                />
              ) : (
                <div className="logo-icon">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              )}
              <span className="logo-text">{appName || 'Formulario'}</span>
            </div>
          </div>

          <input
            ref={logoInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            style={{ display: 'none' }}
            onChange={handleLogoFileChange}
            data-testid="wl-logo-file-input"
          />

          <div className="wl-card-actions">
            <button
              type="button"
              className="primary-btn"
              disabled={uploadingLogo}
              onClick={() => logoInputRef.current?.click()}
              data-audit-ignore="true"
              data-testid="wl-upload-logo-btn"
            >
              <Upload size={15} />
              <span>{uploadingLogo ? 'Enviando...' : 'Enviar Nova Logo'}</span>
            </button>

            {branding?.logo_url && (
              <button
                type="button"
                className="wl-reset-btn"
                disabled={uploadingLogo}
                onClick={handleResetLogo}
                data-audit-ignore="true"
                data-testid="wl-reset-logo-btn"
              >
                <RotateCcw size={15} />
                <span>Restaurar Padrão</span>
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Imagem da Tela de Login */}
        <div className="wl-card" data-testid="wl-login-image-card">
          <div className="wl-card-header">
            <ImageIcon size={18} className="infra-icon-purple" />
            <div>
              <h3>Imagem da Tela de Login</h3>
              <p>Banner exibido na coluna direita da tela de login em tela cheia (PNG, JPG ou WEBP até 5 MB).</p>
            </div>
          </div>

          <div className="wl-login-preview-frame">
            <img
              src={previewBanner}
              alt="Prévia da tela de login"
              className="wl-login-preview-img"
              data-testid="wl-login-image-preview"
            />
          </div>

          <input
            ref={loginImgInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            style={{ display: 'none' }}
            onChange={handleLoginImageFileChange}
            data-testid="wl-login-image-file-input"
          />

          <div className="wl-card-actions">
            <button
              type="button"
              className="primary-btn"
              disabled={uploadingLoginImg}
              onClick={() => loginImgInputRef.current?.click()}
              data-audit-ignore="true"
              data-testid="wl-upload-login-image-btn"
            >
              <Upload size={15} />
              <span>{uploadingLoginImg ? 'Enviando...' : 'Enviar Nova Imagem'}</span>
            </button>

            {branding?.login_image_url && (
              <button
                type="button"
                className="wl-reset-btn"
                disabled={uploadingLoginImg}
                onClick={handleResetLoginImage}
                data-audit-ignore="true"
                data-testid="wl-reset-login-image-btn"
              >
                <RotateCcw size={15} />
                <span>Restaurar Padrão</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
