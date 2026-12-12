const FORBIDDEN_BUTTON_TERMS = [
  'excluir',
  'apagar',
  'deletar',
  'delete',
  'remover',
  'sair',
  'logout',
  'desconectar',
  'salvar',
  'enviar',
  'disparar',
  'publicar',
  'confirmar',
  'criar',
  'novo',
  'adicionar',
  'editar',
  'alterar',
  'atualizar',
  'resetar',
  'redefinir',
  'limpar',
  'restaurar',
  'backup',
  'baixar',
  'download',
  'exportar',
  'importar',
  'executar auditoria',
  'tab-server-audit',
  'nav-item-audit',
  'pagar',
  'comprar',
  'assinar',
  'bloquear',
  'banir',
  'revogar',
  'testar webhook',
  'copiar',
  'selecionar todos',
  'desmarcar todos',
  'fazer backup',
  'convidar',
  'conectar google',
];

export function isSafeButtonToClick(el) {
  if (!el) return false;
  if (el.disabled) return false;
  if (el.getAttribute?.('aria-disabled') === 'true') return false;
  if (el.getAttribute?.('data-audit-ignore') === 'true') return false;
  if (el.getAttribute?.('data-audit-back-btn') === 'true') return false;

  const typeAttr = (el.getAttribute?.('type') || '').toLowerCase();
  if (typeAttr === 'submit' || typeAttr === 'reset') return false;

  const testId = (el.getAttribute?.('data-testid') || '').toLowerCase();
  if (testId.includes('audit')) return false;

  // Sub-abas de navegação apenas trocam a visualização sem disparar mutações
  const className = typeof el.className === 'string' ? el.className : '';
  const isNavigationTab =
    el.getAttribute?.('role') === 'tab' ||
    /\b(sub-tab-btn|infra-subtab-btn|editor-tab-btn|gcal-subtab-btn)\b/.test(className);
  if (isNavigationTab) {
    return true;
  }

  const combined = [
    el.textContent || '',
    el.getAttribute?.('aria-label') || '',
    el.getAttribute?.('title') || '',
    testId,
  ]
    .join(' ')
    .toLowerCase();

  return !FORBIDDEN_BUTTON_TERMS.some((term) => combined.includes(term));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForScreenReady(win, timeoutMs = 4000) {
  const start = performance.now();
  while (performance.now() - start < timeoutMs) {
    const doc = win.document;
    const main = doc?.querySelector('main.main-content') || doc?.body;
    const text = (main?.textContent || '').trim();
    const isLoading =
      Boolean(doc?.querySelector('[data-testid="infra-loading"]')) ||
      /carregando/i.test(text.slice(0, 120));
    if (text.length > 0 && !isLoading) {
      await sleep(160);
      return;
    }
    await sleep(100);
  }
}

function collectSafeButtonsInMain(doc) {
  const main = doc.querySelector('main.main-content') || doc.body;
  if (!main) return [];
  const allButtons = Array.from(main.querySelectorAll('button, [role="tab"]'));
  const safe = allButtons.filter((btn) => {
    if (!isSafeButtonToClick(btn)) return false;
    const rect = btn.getBoundingClientRect?.();
    if (rect && rect.width === 0 && rect.height === 0) return false;
    return true;
  });

  // Prioriza abas e sub-abas
  return safe.sort((a, b) => {
    const aTab = a.getAttribute('role') === 'tab' || a.className.includes('tab') ? 0 : 1;
    const bTab = b.getAttribute('role') === 'tab' || b.className.includes('tab') ? 0 : 1;
    return aTab - bTab;
  });
}

function pressEscape(win) {
  try {
    win.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  } catch {
    // ignore
  }
}

function attachInterceptors(win, errorBucket) {
  const originalFetch = win.fetch?.bind(win);
  if (originalFetch) {
    win.fetch = async (...args) => {
      const reqUrl = typeof args[0] === 'string' ? args[0] : args[0]?.url || 'unknown';
      try {
        const res = await originalFetch(...args);
        if (res.status >= 400) {
          errorBucket.push({
            kind: 'api',
            status_code: res.status,
            url: String(reqUrl).slice(0, 280),
            message: `HTTP ${res.status} em ${String(reqUrl).slice(0, 180)}`,
          });
        }
        return res;
      } catch (err) {
        if (err?.name !== 'AbortError') {
          errorBucket.push({
            kind: 'api',
            url: String(reqUrl).slice(0, 280),
            message: `Erro de rede em ${String(reqUrl).slice(0, 140)}: ${err?.message || err}`,
          });
        }
        throw err;
      }
    };
  }

  const origConsoleError = win.console?.error?.bind(win.console);
  if (origConsoleError) {
    win.console.error = (...args) => {
      const msg = args.map((a) => (typeof a === 'string' ? a : a?.message || String(a))).join(' ');
      if (msg && !msg.includes('AbortError')) {
        errorBucket.push({ kind: 'console', message: msg.slice(0, 500) });
      }
      origConsoleError(...args);
    };
  }

  win.addEventListener('error', (event) => {
    errorBucket.push({
      kind: 'runtime',
      message: (event.message || 'Erro de runtime JavaScript').slice(0, 500),
    });
  });

  win.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason?.message || String(event.reason || 'Promise rejeitada');
    if (!reason.includes('AbortError')) {
      errorBucket.push({ kind: 'runtime', message: reason.slice(0, 500) });
    }
  });
}

function ensureSidebarExpanded(doc) {
  const toggles = doc.querySelectorAll(
    '[data-testid^="nav-group-"][aria-expanded="false"], [data-testid^="nav-category-toggle-"][aria-expanded="false"]'
  );
  toggles.forEach((btn) => btn.click());
}

export async function runBackgroundUiAudit({ onProgress } = {}) {
  const startedAt = performance.now();
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('title', 'Auditoria em Segundo Plano');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '1280px';
  iframe.style.height = '900px';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.src = `${window.location.origin}/?__ui_audit=1`;

  const sections = [];
  let totalButtonsTested = 0;

  try {
    document.body.appendChild(iframe);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Tempo esgotado ao carregar iframe de auditoria.')), 12000);
      iframe.onload = () => {
        clearTimeout(timer);
        resolve();
      };
      iframe.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Falha ao carregar iframe de auditoria.'));
      };
    });

    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    if (!win || !doc) {
      throw new Error('Contexto do iframe indisponível.');
    }

    let currentErrors = [];
    attachInterceptors(win, currentErrors);
    await waitForScreenReady(win, 5000);

    ensureSidebarExpanded(doc);
    await sleep(150);

    const navEls = Array.from(doc.querySelectorAll('[data-testid^="nav-item-"]'));
    const navItems = navEls
      .map((el) => ({
        testId: el.getAttribute('data-testid'),
        label: (el.textContent || '').trim() || el.getAttribute('data-testid'),
      }))
      .filter((item) => item.testId && item.testId !== 'nav-item-audit');

    for (let idx = 0; idx < navItems.length; idx += 1) {
      const navItem = navItems[idx];
      const secStart = performance.now();
      currentErrors.length = 0;

      ensureSidebarExpanded(doc);
      const navBtn = doc.querySelector(`[data-testid="${navItem.testId}"]`);
      if (!navBtn) continue;

      navBtn.click();
      await waitForScreenReady(win, 4500);

      const mainEl = doc.querySelector('main.main-content');
      if (!mainEl || (mainEl.textContent || '').trim().length === 0) {
        currentErrors.push({
          kind: 'blank_screen',
          message: `A tela '${navItem.label}' renderizou vazia (possível crash de componente).`,
        });
      }

      const safeButtons = collectSafeButtonsInMain(doc).slice(0, 12);
      let testedCount = 0;
      for (const btn of safeButtons) {
        if (!doc.body.contains(btn)) continue;
        try {
          btn.click();
          testedCount += 1;
          await sleep(120);
          pressEscape(win);
        } catch (err) {
          currentErrors.push({
            kind: 'runtime',
            message: `Erro ao clicar em '${(btn.textContent || '').trim()}': ${err?.message || err}`,
          });
        }
      }

      totalButtonsTested += testedCount;
      const secResult = {
        id: navItem.testId,
        label: navItem.label,
        status: currentErrors.length > 0 ? 'error' : 'ok',
        buttons_tested: testedCount,
        duration_ms: Math.round(performance.now() - secStart),
        errors: [...currentErrors],
      };
      sections.push(secResult);
      onProgress?.({
        sectionResult: secResult,
        completed: idx + 1,
        total: navItems.length,
      });

      // Varredura profunda nos formulários (até 10 itens)
      if (navItem.testId === 'nav-item-forms') {
        const itemTargets = Array.from(doc.querySelectorAll('[data-audit-item-open]'))
          .slice(0, 10)
          .map((el) => ({
            id: el.getAttribute('data-audit-item-open'),
            title: el.getAttribute('data-audit-item-title') || `Formulário #${el.getAttribute('data-audit-item-open')}`,
          }));

        for (const item of itemTargets) {
          const itemStart = performance.now();
          currentErrors.length = 0;

          const openBtn = doc.querySelector(`[data-audit-item-open="${item.id}"]`);
          if (!openBtn) continue;

          openBtn.click();
          await waitForScreenReady(win, 4000);

          let itemButtonsCount = 0;
          for (let pass = 0; pass < 2; pass += 1) {
            const innerButtons = collectSafeButtonsInMain(doc).slice(0, 10);
            for (const btn of innerButtons) {
              if (!doc.body.contains(btn)) continue;
              try {
                btn.click();
                itemButtonsCount += 1;
                await sleep(100);
                pressEscape(win);
              } catch (err) {
                currentErrors.push({
                  kind: 'runtime',
                  message: `Erro interno em '${item.title}': ${err?.message || err}`,
                });
              }
            }
          }

          totalButtonsTested += itemButtonsCount;
          const itemResult = {
            id: `form-${item.id}`,
            label: `Formulário: ${item.title}`,
            entity_id: String(item.id),
            entity_title: item.title,
            status: currentErrors.length > 0 ? 'error' : 'ok',
            buttons_tested: itemButtonsCount,
            duration_ms: Math.round(performance.now() - itemStart),
            errors: [...currentErrors],
          };
          sections.push(itemResult);
          onProgress?.({
            sectionResult: itemResult,
            completed: idx + 1,
            total: navItems.length,
          });

          const backBtn = doc.querySelector('[data-audit-back-btn="true"]');
          if (backBtn) {
            backBtn.click();
            await waitForScreenReady(win, 3500);
          }
        }
      }
    }

    return {
      duration_ms: Math.round(performance.now() - startedAt),
      total_sections: sections.length,
      total_buttons_tested: totalButtonsTested,
      sections,
    };
  } finally {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }
}
