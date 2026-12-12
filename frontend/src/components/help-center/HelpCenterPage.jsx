import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  BookOpen,
  Search,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
} from 'lucide-react';
import { useBranding } from '../../context/BrandingContext';
import { getVisibleHelpCategories, filterHelpCategories } from './helpCatalog';
import './HelpCenterPage.css';

const AUDIENCE_LABELS = {
  all: 'Todos os usuários',
  admin: 'Admin / Super Admin',
  superadmin: 'Super Admin',
};

const QUICK_SEARCH_TERMS = [
  'Google Agenda',
  'Lógica Condicional',
  'Webhooks',
  'Parcial',
  'FAQ',
];

export default function HelpCenterPage({ currentUser }) {
  const { branding } = useBranding();
  const appName = branding?.app_name || 'Formulario';
  const userRole = currentUser?.role || 'user';

  const [query, setQuery] = useState('');
  const [selectedArticleId, setSelectedArticleId] = useState(null);
  const [tocScrollState, setTocScrollState] = useState({
    canScrollUp: false,
    canScrollDown: false,
  });
  const pageTopRef = useRef(null);
  const tocScrollRef = useRef(null);

  const updateTocScrollMask = useCallback(() => {
    const el = tocScrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const canScrollUp = scrollTop > 4;
    const canScrollDown = scrollTop + clientHeight < scrollHeight - 4;
    setTocScrollState((prev) =>
      prev.canScrollUp === canScrollUp && prev.canScrollDown === canScrollDown
        ? prev
        : { canScrollUp, canScrollDown }
    );
  }, []);

  const handleNavigateArticle = (articleId) => {
    setSelectedArticleId(articleId);
    const mainEl = document.querySelector('main.main-content');
    if (mainEl && typeof mainEl.scrollTo === 'function') {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    pageTopRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const visibleCategories = useMemo(
    () => getVisibleHelpCategories(userRole, appName),
    [userRole, appName]
  );

  const filteredCategories = useMemo(
    () => filterHelpCategories(visibleCategories, query),
    [visibleCategories, query]
  );

  const flatArticles = useMemo(
    () =>
      filteredCategories.flatMap((cat) =>
        cat.articles.map((art) => ({ ...art, categoryTitle: cat.title }))
      ),
    [filteredCategories]
  );

  useEffect(() => {
    if (flatArticles.length === 0) {
      setSelectedArticleId(null);
      return;
    }
    if (!selectedArticleId || !flatArticles.some((a) => a.id === selectedArticleId)) {
      setSelectedArticleId(flatArticles[0].id);
    }
  }, [flatArticles, selectedArticleId]);

  const activeIndex = flatArticles.findIndex((a) => a.id === selectedArticleId);
  const activeArticle = activeIndex >= 0 ? flatArticles[activeIndex] : null;
  const prevArticle = activeIndex > 0 ? flatArticles[activeIndex - 1] : null;
  const nextArticle =
    activeIndex >= 0 && activeIndex < flatArticles.length - 1
      ? flatArticles[activeIndex + 1]
      : null;

  useEffect(() => {
    updateTocScrollMask();
    const el = tocScrollRef.current;
    if (!el) return undefined;

    window.addEventListener('resize', updateTocScrollMask);
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateTocScrollMask);
      observer.observe(el);
    }

    return () => {
      window.removeEventListener('resize', updateTocScrollMask);
      observer?.disconnect();
    };
  }, [filteredCategories, selectedArticleId, updateTocScrollMask]);

  return (
    <div className="help-page" ref={pageTopRef} data-testid="help-center-page">
      {/* Header + Barra de Pesquisa */}
      <div className="help-hero-card">
        <div className="help-hero-top">
          <div className="infra-header-icon">
            <BookOpen size={20} />
          </div>
          <div>
            <h2>Central de Ajuda — {appName}</h2>
            <p>
              Documentação passo a passo de cada funcionalidade para você dominar o {appName} desde o primeiro acesso.
            </p>
          </div>
        </div>

        <div className="help-search-row">
          <Search size={17} className="help-search-icon" />
          <input
            type="text"
            name="help_center_search_input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            data-lpignore="true"
            data-form-type="other"
            placeholder="Pesquise por funcionalidade, botão ou dúvida (ex.: Google Agenda, ramificação, webhook)..."
            className="help-search-input"
            data-testid="help-search-input"
          />
          {query && (
            <button
              type="button"
              className="help-clear-search-btn"
              onClick={() => setQuery('')}
              aria-label="Limpar pesquisa"
              data-testid="help-clear-search-btn"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="help-quick-chips">
          <span className="help-quick-label">Buscas rápidas:</span>
          {QUICK_SEARCH_TERMS.map((term) => (
            <button
              key={term}
              type="button"
              className={`help-quick-chip ${query.toLowerCase() === term.toLowerCase() ? 'active' : ''}`}
              onClick={() => setQuery(term)}
              data-testid={`help-chip-${term.toLowerCase().replace(/\s+/g, '-')}`}
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      {/* Conteúdo 2 Colunas */}
      {flatArticles.length === 0 ? (
        <div className="help-empty-card" data-testid="help-empty-results">
          <p>
            Nenhum guia encontrado para <strong>&quot;{query}&quot;</strong>. Tente outro termo ou limpe a busca.
          </p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => setQuery('')}
          >
            Mostrar toda a documentação
          </button>
        </div>
      ) : (
        <div className="help-layout-grid">
          {/* Índice lateral de categorias (altura sincronizada ao artigo com scroll + máscara) */}
          <aside
            className={`help-toc-card ${tocScrollState.canScrollUp ? 'has-scroll-top' : ''} ${
              tocScrollState.canScrollDown ? 'has-scroll-bottom' : ''
            }`}
            aria-label="Índice da documentação"
            data-testid="help-toc-card"
          >
            <div
              className="help-toc-scroll"
              ref={tocScrollRef}
              onScroll={updateTocScrollMask}
              data-testid="help-toc-scroll"
            >
              {filteredCategories.map((cat) => (
                <div key={cat.id} className="help-toc-group">
                  <div className="help-toc-group-title">{cat.title}</div>
                  <div className="help-toc-items">
                    {cat.articles.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        className={`help-toc-btn ${art.id === selectedArticleId ? 'active' : ''}`}
                        onClick={() => handleNavigateArticle(art.id)}
                        data-testid={`help-article-nav-${art.id}`}
                      >
                        {art.title}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* Leitura do Artigo */}
          {activeArticle && (
            <article className="help-article-card" data-testid="help-article-view">
              <div className="help-article-meta">
                <span className="help-category-badge">{activeArticle.categoryTitle}</span>
                <span className="help-audience-badge">
                  {AUDIENCE_LABELS[activeArticle.audience] || 'Todos os usuários'}
                </span>
              </div>

              <h3 className="help-article-title" data-testid="help-article-title">
                {activeArticle.title}
              </h3>
              <p className="help-article-summary">{activeArticle.summary}</p>

              <div className="help-purpose-box">
                <div className="help-section-heading">
                  <CheckCircle2 size={16} className="infra-icon-blue" />
                  <h4>Para que serve</h4>
                </div>
                <p>{activeArticle.purpose}</p>
              </div>

              <div className="help-steps-section">
                <h4 className="help-steps-heading">Passo a passo</h4>
                <ol className="help-steps-list">
                  {activeArticle.steps.map((step, idx) => (
                    <li key={idx} className="help-step-item">
                      <span className="help-step-number">{idx + 1}</span>
                      <span className="help-step-text">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {activeArticle.tips && activeArticle.tips.length > 0 && (
                <div className="help-tips-box">
                  <div className="help-section-heading">
                    <Lightbulb size={16} className="infra-icon-amber" />
                    <h4>Dicas e pontos de atenção</h4>
                  </div>
                  <ul>
                    {activeArticle.tips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="help-article-footer">
                <div className="help-nav-slot slot-prev">
                  {prevArticle && (
                    <button
                      type="button"
                      className="help-nav-btn nav-prev"
                      onClick={() => handleNavigateArticle(prevArticle.id)}
                      data-testid="help-prev-article-btn"
                    >
                      <ChevronLeft size={16} className="help-nav-chevron" />
                      <span className="help-nav-text">Anterior: {prevArticle.title}</span>
                    </button>
                  )}
                </div>

                <div className="help-nav-slot slot-next">
                  {nextArticle && (
                    <button
                      type="button"
                      className="help-nav-btn nav-next"
                      onClick={() => handleNavigateArticle(nextArticle.id)}
                      data-testid="help-next-article-btn"
                    >
                      <span className="help-nav-text">Próximo: {nextArticle.title}</span>
                      <ChevronRight size={16} className="help-nav-chevron" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}
