import React, { useState, useEffect } from 'react';
import { X, Eye, EyeOff, Wand2, Copy, Check, UserCheck } from 'lucide-react';
import { COUNTRY_CODES } from '../../constants/countryCodes';
import PasswordRequirements from '../register/PasswordRequirements';
import {
  getPasswordRules,
  isPasswordStrong,
  generateStrongPassword,
  formatPhoneWithDdd,
  buildFullWhatsapp,
} from './userFormUtils';
import './CreateManualUserModal.css';

export default function CreateManualUserModal({
  isOpen,
  onClose,
  onSubmit,
  loading,
  error,
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [ddi, setDdi] = useState('+55');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setEmail('');
    setRole('user');
    setDdi('+55');
    setPhoneNumber('');
    setPassword('');
    setPasswordConfirm('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setCopiedPassword(false);
    setLocalError('');
    setFieldsUnlocked(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const passwordRules = getPasswordRules(password);
  const strongPassword = isPasswordStrong(password);
  const passwordsMatch = !passwordConfirm || password === passwordConfirm;

  const handleGeneratePassword = () => {
    const generated = generateStrongPassword(14);
    setPassword(generated);
    setPasswordConfirm(generated);
    setShowPassword(true);
    setShowConfirmPassword(true);
    setLocalError('');
  };

  const handleCopyPassword = () => {
    if (!password) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(password);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    }
  };

  const handlePhoneChange = (e) => {
    setPhoneNumber(formatPhoneWithDdd(e.target.value, ddi));
  };

  const handleDdiChange = (e) => {
    const newDdi = e.target.value;
    setDdi(newDdi);
    if (phoneNumber) {
      setPhoneNumber(formatPhoneWithDdd(phoneNumber, newDdi));
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (name.trim().length < 2) {
      setLocalError('Informe um nome com pelo menos 2 caracteres.');
      return;
    }

    if (!strongPassword) {
      setLocalError('A senha não atende a todos os requisitos de segurança.');
      return;
    }

    if (password !== passwordConfirm) {
      setLocalError('As senhas digitadas não coincidem.');
      return;
    }

    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (digitsOnly.length > 0 && digitsOnly.length < 8) {
      setLocalError('Informe o WhatsApp completo com DDD e número ou deixe o campo em branco.');
      return;
    }

    const whatsapp = buildFullWhatsapp(ddi, phoneNumber);
    await onSubmit({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      whatsapp,
      password,
      password_confirm: passwordConfirm,
    });
  };

  const displayedError = localError || error;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-user-modal-title"
      data-testid="create-manual-user-modal-overlay"
    >
      <div
        className="modal-content manual-user-modal-content"
        data-testid="create-manual-user-modal-content"
      >
        <div className="modal-header">
          <h3 id="manual-user-modal-title">Criar Usuário Manualmente</h3>
          <button
            type="button"
            className="close-modal-btn"
            onClick={onClose}
            disabled={loading}
            aria-label="Fechar modal"
            data-testid="close-manual-user-modal-btn"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="modal-form" autoComplete="off" data-testid="manual-user-form">
          {displayedError && (
            <div className="auth-error-banner" data-testid="manual-user-error-banner">
              {displayedError}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="manual-user-name">Nome completo</label>
            <input
              id="manual-user-name"
              name="manual_user_fullname"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={() => setFieldsUnlocked(true)}
              readOnly={!fieldsUnlocked}
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              placeholder="Ex.: Maria Silva"
              maxLength={120}
              required
              disabled={loading}
              data-testid="manual-user-name-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="manual-user-email">E-mail</label>
            <input
              id="manual-user-email"
              name="manual_user_contact_email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => setFieldsUnlocked(true)}
              readOnly={!fieldsUnlocked}
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              placeholder="usuario@empresa.com"
              required
              disabled={loading}
              data-testid="manual-user-email-input"
            />
            <small className="help-text">
              O usuário será ativado imediatamente, sem envio de código de verificação por e-mail.
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="manual-user-role">Perfil de Acesso</label>
            <select
              id="manual-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={loading}
              data-testid="manual-user-role-select"
            >
              <option value="user">Usuário comum</option>
              <option value="admin">Administrador (Admin)</option>
            </select>
            <small className="help-text">
              * O perfil Super Admin não pode ser criado manualmente.
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="manual-user-phone">
              WhatsApp <span className="optional-tag">(opcional)</span>
            </label>
            <div className="whatsapp-input-row">
              <select
                id="manual-user-ddi"
                aria-label="Código do país (DDI)"
                className="whatsapp-ddi-select"
                value={ddi}
                onChange={handleDdiChange}
                disabled={loading}
                data-testid="manual-user-ddi-select"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code}
                  </option>
                ))}
              </select>
              <input
                id="manual-user-phone"
                name="manual_user_whatsapp"
                type="tel"
                className="whatsapp-number-input"
                value={phoneNumber}
                onChange={handlePhoneChange}
                onFocus={() => setFieldsUnlocked(true)}
                readOnly={!fieldsUnlocked}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                placeholder={ddi === '+55' ? '(11) 99999-9999' : 'DDD + Número'}
                disabled={loading}
                data-testid="manual-user-phone-input"
              />
            </div>
          </div>

          <div className="form-group">
            <div className="password-label-row">
              <label htmlFor="manual-user-password">Senha</label>
              <div className="password-tools-group">
                {password && (
                  <button
                    type="button"
                    className="generate-password-btn"
                    onClick={handleCopyPassword}
                    disabled={loading}
                    data-testid="copy-generated-password-btn"
                  >
                    {copiedPassword ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedPassword ? 'Copiada!' : 'Copiar'}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="generate-password-btn"
                  onClick={handleGeneratePassword}
                  disabled={loading}
                  data-testid="generate-strong-password-btn"
                >
                  <Wand2 size={13} />
                  <span>Gerar senha forte</span>
                </button>
              </div>
            </div>
            <div className="password-input-wrapper">
              <input
                id="manual-user-password"
                name="manual_user_new_secret"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setFieldsUnlocked(true)}
                readOnly={!fieldsUnlocked}
                autoComplete="new-password"
                data-lpignore="true"
                data-form-type="other"
                placeholder="Mínimo de 12 caracteres"
                required
                disabled={loading}
                data-testid="manual-user-password-input"
              />
              <button
                type="button"
                className="toggle-password-visibility-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                data-testid="toggle-manual-password-btn"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <PasswordRequirements rules={passwordRules} />
          </div>

          <div className="form-group">
            <label htmlFor="manual-user-password-confirm">Confirmar Senha</label>
            <div className="password-input-wrapper">
              <input
                id="manual-user-password-confirm"
                name="manual_user_confirm_secret"
                type={showConfirmPassword ? 'text' : 'password'}
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                onFocus={() => setFieldsUnlocked(true)}
                readOnly={!fieldsUnlocked}
                autoComplete="new-password"
                data-lpignore="true"
                data-form-type="other"
                placeholder="Repita a senha"
                required
                disabled={loading}
                data-testid="manual-user-password-confirm-input"
              />
              <button
                type="button"
                className="toggle-password-visibility-btn"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                data-testid="toggle-manual-password-confirm-btn"
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {!passwordsMatch && (
              <span className="password-mismatch-hint" data-testid="password-mismatch-hint">
                As senhas não coincidem.
              </span>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              onClick={onClose}
              className="cancel-btn"
              disabled={loading}
              data-testid="cancel-manual-user-btn"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="primary-btn"
              disabled={loading}
              data-testid="submit-manual-user-btn"
            >
              <UserCheck size={16} />
              <span>{loading ? 'Criando...' : 'Criar Usuário'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
