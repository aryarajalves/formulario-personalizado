/**
 * Utilitários de tema e contraste automático para formulários públicos e prévia do editor.
 * Garante alta legibilidade em temas claros, escuros e cores personalizadas.
 */

export const DEFAULT_FORM_THEME = {
  primaryColor: '#3b82f6',
  backgroundColor: '#090d16',
  textColor: '#f8fafc',
  buttonTextColor: '#ffffff',
};

/**
 * Converte cor hexadecimal (#RGB ou #RRGGBB) em componentes RGB.
 */
export function parseHexColor(color) {
  if (!color || typeof color !== 'string') return null;
  const trimmed = color.trim();
  const match = trimmed.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return null;

  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }

  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

/**
 * Calcula a luminância relativa WCAG (0 = preto, 1 = branco).
 */
export function getRelativeLuminance(color) {
  const rgb = parseHexColor(color);
  if (!rgb) return 0;

  const normalize = (channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };

  return 0.2126 * normalize(rgb.r) + 0.7152 * normalize(rgb.g) + 0.0722 * normalize(rgb.b);
}

/**
 * Retorna true quando a cor de fundo é clara (exige textos escuros para contraste).
 */
export function isLightColor(color) {
  return getRelativeLuminance(color) > 0.45;
}

/**
 * Calcula razão de contraste WCAG entre duas cores hex (1 a 21).
 */
export function getContrastRatio(colorA, colorB) {
  const lumA = getRelativeLuminance(colorA);
  const lumB = getRelativeLuminance(colorB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Retorna as variáveis CSS e estilos inline completos para o formulário,
 * adaptando superfícies, bordas, textos secundários e placeholders ao modo claro/escuro.
 */
export function buildFormThemeStyles(theme = {}) {
  const backgroundColor = theme?.backgroundColor || DEFAULT_FORM_THEME.backgroundColor;
  const lightBg = isLightColor(backgroundColor);

  const primaryColor = theme?.primaryColor || (lightBg ? '#2563eb' : DEFAULT_FORM_THEME.primaryColor);
  const buttonTextColor = theme?.buttonTextColor || DEFAULT_FORM_THEME.buttonTextColor;

  let textColor = theme?.textColor || (lightBg ? '#0f172a' : '#f8fafc');
  // Se o texto configurado ficar ilegível no fundo (contraste < 2.2), aplica fallback seguro
  if (parseHexColor(backgroundColor) && parseHexColor(textColor)) {
    if (getContrastRatio(backgroundColor, textColor) < 2.2) {
      textColor = lightBg ? '#0f172a' : '#f8fafc';
    }
  }

  return {
    '--form-primary': primaryColor,
    '--form-bg': backgroundColor,
    '--form-text': textColor,
    '--form-btn-text': buttonTextColor,
    '--form-text-muted': lightBg ? '#334155' : '#cbd5e1',
    '--form-text-subtle': lightBg ? '#475569' : '#94a3b8',
    '--form-input-text': lightBg ? '#0f172a' : textColor,
    '--form-placeholder': lightBg ? '#64748b' : '#94a3b8',
    '--form-surface': lightBg ? '#ffffff' : 'rgba(30, 41, 59, 0.65)',
    '--form-surface-hover': lightBg ? '#f1f5f9' : 'rgba(51, 65, 85, 0.85)',
    '--form-border': lightBg ? '#cbd5e1' : 'rgba(148, 163, 184, 0.35)',
    '--form-kbd-bg': lightBg ? '#f1f5f9' : '#0f172a',
    '--form-kbd-border': lightBg ? '#cbd5e1' : '#475569',
    '--form-kbd-text': lightBg ? '#334155' : '#cbd5e1',
    '--form-progress-track': lightBg ? 'rgba(15, 23, 42, 0.1)' : 'rgba(255, 255, 255, 0.1)',
    '--form-badge-bg': lightBg ? 'rgba(15, 23, 42, 0.07)' : 'rgba(255, 255, 255, 0.08)',
    '--form-star-inactive': lightBg ? '#cbd5e1' : '#475569',
    '--form-required-star': lightBg ? '#dc2626' : '#facc15',
    '--form-card-shadow': lightBg
      ? '0 1px 3px rgba(15, 23, 42, 0.08)'
      : 'none',
    background: backgroundColor,
    color: textColor,
  };
}
