import { describe, it, expect } from 'vitest';
import {
  isLightColor,
  getContrastRatio,
  buildFormThemeStyles,
} from './formThemeUtils';

describe('formThemeUtils', () => {
  it('identifies light and dark background colors accurately', () => {
    expect(isLightColor('#f8fafc')).toBe(true);
    expect(isLightColor('#ffffff')).toBe(true);
    expect(isLightColor('#090d16')).toBe(false);
    expect(isLightColor('#0f0a1c')).toBe(false);
  });

  it('builds high-contrast CSS variables for Claro Minimalista theme', () => {
    const styles = buildFormThemeStyles({
      primaryColor: '#2563eb',
      backgroundColor: '#f8fafc',
      textColor: '#0f172a',
      buttonTextColor: '#ffffff',
    });

    expect(styles['--form-text']).toBe('#0f172a');
    expect(styles['--form-text-muted']).toBe('#334155');
    expect(styles['--form-input-text']).toBe('#0f172a');
    expect(styles['--form-surface']).toBe('#ffffff');
    expect(getContrastRatio(styles['--form-bg'], styles['--form-text'])).toBeGreaterThan(10);
  });

  it('auto-corrects unreadable text color on light background', () => {
    const styles = buildFormThemeStyles({
      primaryColor: '#2563eb',
      backgroundColor: '#ffffff',
      textColor: '#f8fafc',
    });

    expect(styles['--form-text']).toBe('#0f172a');
  });

  it('keeps high-contrast light text on dark themes', () => {
    const styles = buildFormThemeStyles({
      primaryColor: '#8b5cf6',
      backgroundColor: '#0f0a1c',
      textColor: '#f8fafc',
    });

    expect(styles['--form-text']).toBe('#f8fafc');
    expect(styles['--form-text-muted']).toBe('#cbd5e1');
    expect(getContrastRatio(styles['--form-bg'], styles['--form-text'])).toBeGreaterThan(10);
  });
});
