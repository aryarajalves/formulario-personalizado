import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WhiteLabelSettings } from './index';
import { BrandingProvider } from '../../context/BrandingContext';
import { ToastProvider } from '../../context/ToastContext';

describe('WhiteLabelSettings', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'mock_token');
    vi.restoreAllMocks();
  });

  it('loads branding, updates project name and updates document title', async () => {
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/v1/branding' && options?.method === 'PUT') {
        const body = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          text: async () =>
            JSON.stringify({
              app_name: body.app_name,
              logo_url: null,
              login_image_url: null,
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          app_name: 'Formulario',
          logo_url: null,
          login_image_url: null,
        }),
      });
    });

    render(
      <ToastProvider>
        <BrandingProvider>
          <WhiteLabelSettings />
        </BrandingProvider>
      </ToastProvider>
    );

    const input = await screen.findByTestId('wl-app-name-input');
    expect(screen.getByTestId('wl-name-form')).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('autocomplete', 'off');

    fireEvent.change(input, { target: { value: 'Minha Plataforma' } });
    fireEvent.click(screen.getByTestId('wl-save-name-btn'));

    await waitFor(() => {
      expect(document.title).toBe('Minha Plataforma');
    });
  });

  it('uploads logo and updates favicon automatically', async () => {
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/v1/branding/upload-logo' && options?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          text: async () =>
            JSON.stringify({
              app_name: 'Formulario',
              logo_url: '/api/v1/branding/assets/logo_test123.png',
              login_image_url: null,
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          app_name: 'Formulario',
          logo_url: null,
          login_image_url: null,
        }),
      });
    });

    render(
      <ToastProvider>
        <BrandingProvider>
          <WhiteLabelSettings />
        </BrandingProvider>
      </ToastProvider>
    );

    const fileInput = await screen.findByTestId('wl-logo-file-input');
    const file = new File(['png-bytes'], 'logo.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByTestId('wl-logo-preview-img')).toHaveAttribute(
        'src',
        '/api/v1/branding/assets/logo_test123.png'
      );
      const favicon = document.querySelector("link[rel~='icon']");
      expect(favicon?.getAttribute('href')).toContain('/api/v1/branding/assets/logo_test123.png');
    });
  });
});
