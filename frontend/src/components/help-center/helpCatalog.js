import { getAppHelpCategories } from './helpDocsApp';
import { getAdminAndFaqHelpCategories } from './helpDocsAdminAndFaq';

export function normalizeSearchText(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function canRoleViewAudience(userRole = 'user', audience = 'all') {
  if (audience === 'all') return true;
  if (audience === 'admin') return userRole === 'admin' || userRole === 'superadmin';
  if (audience === 'superadmin') return userRole === 'superadmin';
  return false;
}

export function getVisibleHelpCategories(userRole = 'user', appName = 'Formulario') {
  const brand = (appName || 'Formulario').trim();
  const allCategories = [
    ...getAppHelpCategories(brand),
    ...getAdminAndFaqHelpCategories(brand),
  ];

  return allCategories
    .filter((cat) => canRoleViewAudience(userRole, cat.audience))
    .map((cat) => ({
      ...cat,
      articles: cat.articles.filter((art) => canRoleViewAudience(userRole, art.audience)),
    }))
    .filter((cat) => cat.articles.length > 0);
}

export function filterHelpCategories(categories = [], query = '') {
  const q = normalizeSearchText(query);
  if (!q) return categories;

  return categories
    .map((cat) => {
      const matchingArticles = cat.articles.filter((art) => {
        const haystack = normalizeSearchText(
          [
            cat.title,
            art.title,
            art.summary,
            art.purpose,
            ...(art.steps || []),
            ...(art.tips || []),
            ...(art.tags || []),
          ].join(' ')
        );
        return haystack.includes(q);
      });
      return { ...cat, articles: matchingArticles };
    })
    .filter((cat) => cat.articles.length > 0);
}
