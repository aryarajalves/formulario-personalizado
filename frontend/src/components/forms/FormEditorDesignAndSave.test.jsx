import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import FormEditor from './FormEditor';
import { ToastProvider } from '../../context/ToastContext';

describe('FormEditor Component - Design, Mobile & Manual Save', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('auth_token', 'mock_token');
  });

  it('allows editing question title via right config panel and saves when clicking Salvar', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 1,
          title: 'Formulário Teste Edição',
          slug: 'form-edicao',
          status: 'PUBLICADO',
          questions: [
            { id: 'q1', type: 'email', title: 'Qual é o seu e-mail?' }
          ],
          ending_screens: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 1,
          title: 'Formulário Teste Edição',
          slug: 'form-edicao',
          status: 'PUBLICADO',
          questions: [
            { id: 'q1', type: 'email', title: 'Por favor, informe seu melhor e-mail comercial' }
          ],
          ending_screens: []
        })
      });

    render(
      <ToastProvider>
        <FormEditor formId={1} onBack={() => {}} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('config-question-title-input')).toBeDefined();
    });

    const titleInput = screen.getByTestId('config-question-title-input');
    expect(titleInput.value).toBe('Qual é o seu e-mail?');

    fireEvent.change(titleInput, { target: { value: 'Por favor, informe seu melhor e-mail comercial' } });
    fireEvent.blur(titleInput);

    const saveBtn = screen.getByTestId('editor-save-btn');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/forms/1'),
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('Por favor, informe seu melhor e-mail comercial')
        })
      );
    });
  });

  it('switches to Design tab and customizes form colors and presets', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 1,
          title: 'Formulário com Design',
          slug: 'form-design',
          status: 'PUBLICADO',
          questions: [{ id: 'q1', type: 'short_text', title: 'Pergunta 1' }],
          theme: { primaryColor: '#3b82f6', backgroundColor: '#090d16' }
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 1,
          title: 'Formulário com Design',
          slug: 'form-design',
          status: 'PUBLICADO',
          questions: [{ id: 'q1', type: 'short_text', title: 'Pergunta 1' }],
          theme: { primaryColor: '#7c3aed', backgroundColor: '#0f0a1c' }
        })
      });

    render(
      <ToastProvider>
        <FormEditor formId={1} onBack={() => {}} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tab-sidebar-design')).toBeDefined();
    });

    fireEvent.click(screen.getByTestId('tab-sidebar-design'));

    expect(screen.getByTestId('design-theme-panel')).toBeDefined();
    expect(screen.queryByText('Configurações')).toBeNull();

    const presetNeon = screen.getByTestId('preset-neon-violet');
    expect(presetNeon).toBeDefined();
    fireEvent.click(presetNeon);

    const saveBtn = screen.getByTestId('editor-save-btn');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/forms/1'),
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('#7c3aed')
        })
      );
    });
  });

  it('renders mobile editor subnav and switches between questions, canvas, and config panels on mobile', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 1,
        title: 'Formulário Teste Mobile',
        slug: 'form-mobile',
        status: 'PUBLICADO',
        questions: [{ id: 'q1', type: 'short_text', title: 'Pergunta Mobile' }],
      })
    });

    const { container } = render(
      <ToastProvider>
        <FormEditor formId={1} onBack={() => {}} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('mobile-editor-subnav')).toBeDefined();
    });

    const workspace = container.querySelector('.editor-workspace');
    expect(workspace).toHaveClass('mobile-view-questions');

    fireEvent.click(screen.getByTestId('mobile-subnav-canvas'));
    expect(workspace).toHaveClass('mobile-view-canvas');

    fireEvent.click(screen.getByTestId('mobile-subnav-config'));
    expect(workspace).toHaveClass('mobile-view-config');

    fireEvent.click(screen.getByTestId('mobile-subnav-questions'));
    expect(workspace).toHaveClass('mobile-view-questions');
  });

  it('does not auto-save on change and saves only when clicking the manual Salvar button', async () => {
    let putCalled = false;
    global.fetch = vi.fn().mockImplementation((url, options) => {
      if (options?.method === 'PUT') {
        putCalled = true;
        return Promise.resolve({
          ok: true,
          json: async () => ({
            id: 1,
            title: 'Formulário Sem AutoSave',
            slug: 'form-manual-save',
            status: 'PUBLICADO',
            questions: [{ id: 'q1', type: 'short_text', title: 'Título Modificado' }],
            ending_screens: []
          })
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          id: 1,
          title: 'Formulário Sem AutoSave',
          slug: 'form-manual-save',
          status: 'PUBLICADO',
          questions: [{ id: 'q1', type: 'short_text', title: 'Título Original' }],
          ending_screens: []
        })
      });
    });

    render(
      <ToastProvider>
        <FormEditor formId={1} onBack={() => {}} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('config-question-title-input')).toBeDefined();
    });

    const titleInput = screen.getByTestId('config-question-title-input');
    const saveBtn = screen.getByTestId('editor-save-btn');

    expect(saveBtn).not.toHaveClass('has-changes');

    fireEvent.change(titleInput, { target: { value: 'Título Modificado' } });
    fireEvent.blur(titleInput);

    expect(putCalled).toBe(false);
    expect(saveBtn).toHaveClass('has-changes');

    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(putCalled).toBe(true);
      expect(saveBtn).not.toHaveClass('has-changes');
    });
  });
});
