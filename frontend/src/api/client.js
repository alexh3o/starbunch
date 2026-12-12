import { i18n } from '../i18n';

async function request(path, options = {}) {
  const config = {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  };

  if (config.body && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }

  const response = await fetch(path, config);
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const message = data?.error || i18n.global.t('errors.serverStatus', { status: response.status });
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
  getAuthStatus: () => request('/api/auth/status'),
  setupAdmin: (payload) => request('/api/auth/setup', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  // Settings
  getLocalAddresses: () => request('/api/settings/local-addresses'),
  updateLocalAddresses: (localAddresses) =>
    request('/api/settings/local-addresses', {
      method: 'PUT',
      body: { local_addresses: localAddresses }
    }),
  exportGlobalBackup: async () => {
    const response = await fetch('/api/settings/backup/export', { credentials: 'same-origin' });
    if (!response.ok) {
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      throw new Error(data?.error || i18n.global.t('errors.serverStatus', { status: response.status }));
    }
    const disposition = response.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/i);
    const filename = match ? match[1] : `starbunch-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    const blob = await response.blob();
    return { blob, filename };
  },
  importGlobalBackup: async (file) => {
    const buffer = await file.arrayBuffer();
    const response = await fetch('/api/settings/backup/import', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/zip'
      },
      body: buffer
    });
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      throw new Error(data?.error || i18n.global.t('errors.serverStatus', { status: response.status }));
    }
    return data;
  },

  // Users
  getUsers: () => request('/api/users'),
  createUser: (payload) => request('/api/users', { method: 'POST', body: payload }),
  updateUser: (id, payload) => request(`/api/users/${id}`, { method: 'PATCH', body: payload }),
  deleteUser: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),
  exportUserSites: (id) => request(`/api/users/${id}/export`),
  importUserSites: (id, payload) => request(`/api/users/${id}/import`, { method: 'POST', body: payload }),
  updateMyPreferences: (payload) =>
    request('/api/users/me/preferences', { method: 'PATCH', body: payload }),
  getBgImages: (userId, mode) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (mode === 'pattern' || mode === 'wallpaper') params.set('mode', mode);
    const qs = params.toString();
    return request(`/api/users/bg-images${qs ? `?${qs}` : ''}`);
  },
  uploadBgImage: (payload) =>
    request('/api/users/bg-images', { method: 'POST', body: payload }),
  deleteBgImage: (id, userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/users/bg-images/${id}${query}`, { method: 'DELETE' });
  },
  setTileSize: (payload) =>
    request('/api/users/tile-size', { method: 'PUT', body: payload }),
  setCategoryTileSize: (payload) =>
    request('/api/users/category-tile-size', { method: 'PUT', body: payload }),
  setCardPreferences: (payload) =>
    request('/api/users/card-preferences', { method: 'PUT', body: payload }),
  reorderCards: (payload) =>
    request('/api/users/cards-reorder', { method: 'PUT', body: payload }),
  duplicateCard: (payload) =>
    request('/api/users/cards-duplicate', { method: 'POST', body: payload }),
  moveCardToTab: (payload) =>
    request('/api/users/cards-move-tab', { method: 'PUT', body: payload }),

  // Tabs
  getTabs: (userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/tabs${query}`);
  },
  createTab: (payload) => request('/api/tabs', { method: 'POST', body: payload }),
  updateTab: (id, payload) => request(`/api/tabs/${id}`, { method: 'PATCH', body: payload }),
  reorderTabs: (payload) => request('/api/tabs/reorder', { method: 'PUT', body: payload }),
  deleteTab: (id) => request(`/api/tabs/${id}`, { method: 'DELETE' }),

  // Categories
  getCategories: (userId, tabId) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (tabId) params.set('tabId', String(tabId));
    const qs = params.toString();
    return request(`/api/categories${qs ? `?${qs}` : ''}`);
  },
  createCategory: (payload) => request('/api/categories', { method: 'POST', body: payload }),
  updateCategory: (id, payload) =>
    request(`/api/categories/${id}`, { method: 'PATCH', body: payload }),
  deleteCategory: (id) => request(`/api/categories/${id}`, { method: 'DELETE' }),
  reorderCategories: (orderedIds) =>
    request('/api/categories/reorder', { method: 'PUT', body: { orderedIds } }),
  setCategoryVisibility: (id, payload) =>
    request(`/api/categories/${id}/visibility`, { method: 'PUT', body: payload }),
  addSharedCategoryToPage: (id, userId, tabId) =>
    request(`/api/categories/${id}/add-to-page`, { method: 'POST', body: { user_id: userId, tab_id: tabId } }),
  removeSharedCategoryFromPage: (id, userId, tabId) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (tabId) params.set('tabId', String(tabId));
    const qs = params.toString();
    return request(`/api/categories/${id}/from-page${qs ? `?${qs}` : ''}`, { method: 'DELETE' });
  },

  // Catalogue de sites (admin / membre / contrôle parental lecture seule)
  getSites: (userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/sites${query}`);
  },
  createSite: (payload) => request('/api/sites', { method: 'POST', body: payload }),
  bulkImportSites: (payload) => request('/api/sites/bulk', { method: 'POST', body: payload }),
  bulkUpdateSitesAge: (payload) => request('/api/sites/bulk-age', { method: 'PATCH', body: payload }),
  bulkUpdateContent: (payload) => request('/api/sites/bulk', { method: 'PATCH', body: payload }),
  updateSite: (id, payload) => request(`/api/sites/${id}`, { method: 'PATCH', body: payload }),
  deleteSite: (id) => request(`/api/sites/${id}`, { method: 'DELETE' }),

  // Sélection et ordre des sites visibles par profil
  getAvailableSites: (userId, { rss } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (rss === true || rss === '1') params.set('rss', '1');
    else if (rss === 'all') params.set('rss', 'all');
    const qs = params.toString();
    return request(`/api/sites/available${qs ? `?${qs}` : ''}`);
  },
  saveSiteSelection: (payload) => request('/api/sites/selection', { method: 'PUT', body: payload }),
  reorderSites: (payload) => request('/api/sites/reorder', { method: 'PUT', body: payload }),
  reorderCategoryTabs: (payload) => request('/api/sites/reorder-tabs', { method: 'PUT', body: payload }),

  // Gestion des catégories partagées
  getManagedCategories: (userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/categories/manage${query}`);
  },

  // Étiquettes privées par utilisateur
  getTags: (userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/tags${query}`);
  },
  createTag: (payload) => request('/api/tags', { method: 'POST', body: payload }),
  updateTag: (id, payload) => request(`/api/tags/${id}`, { method: 'PATCH', body: payload }),
  deleteTag: (id, userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/tags/${id}${query}`, { method: 'DELETE' });
  },
  setItemTags: (payload) => request('/api/tags/items', { method: 'PUT', body: payload }),

  // Moteurs de recherche
  getSearchEngines: ({ all = false, userId } = {}) => {
    const params = new URLSearchParams();
    if (all) params.set('all', '1');
    if (userId) params.set('userId', String(userId));
    const qs = params.toString();
    return request(`/api/search-engines${qs ? `?${qs}` : ''}`);
  },
  createSearchEngine: (payload) => request('/api/search-engines', { method: 'POST', body: payload }),
  updateSearchEngine: (id, payload) =>
    request(`/api/search-engines/${id}`, { method: 'PATCH', body: payload }),
  deleteSearchEngine: (id) => request(`/api/search-engines/${id}`, { method: 'DELETE' }),

  // Étiquettes de langues
  getLanguages: () => request('/api/languages'),
  createLanguage: (payload) => request('/api/languages', { method: 'POST', body: payload }),
  deleteLanguage: (code) => request(`/api/languages/${encodeURIComponent(code)}`, { method: 'DELETE' }),

  // Boîtes de recherche utilisateur
  getSearchBoxes: (userId, tabId) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (tabId) params.set('tabId', String(tabId));
    const qs = params.toString();
    return request(`/api/search-boxes${qs ? `?${qs}` : ''}`);
  },
  createSearchBox: (payload) => request('/api/search-boxes', { method: 'POST', body: payload }),
  deleteSearchBox: (id) => request(`/api/search-boxes/${id}`, { method: 'DELETE' }),

  // Cartes RSS utilisateur
  getRssCards: (userId, tabId) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (tabId) params.set('tabId', String(tabId));
    const qs = params.toString();
    return request(`/api/rss-cards${qs ? `?${qs}` : ''}`);
  },
  createRssCard: (payload) => request('/api/rss-cards', { method: 'POST', body: payload }),
  updateRssCard: (id, payload) => request(`/api/rss-cards/${id}`, { method: 'PATCH', body: payload }),
  deleteRssCard: (id) => request(`/api/rss-cards/${id}`, { method: 'DELETE' }),
  getRssCardItems: (id, { refresh = false } = {}) => {
    const query = refresh ? '?refresh=1' : '';
    return request(`/api/rss-cards/${id}/items${query}`);
  },
  getRssSiteItems: (siteId, { userId, refresh = false, maxItems = 5 } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (refresh) params.set('refresh', '1');
    if (maxItems) params.set('maxItems', String(maxItems));
    const qs = params.toString();
    return request(`/api/rss-cards/site/${siteId}/items${qs ? `?${qs}` : ''}`);
  },

  // Widgets utilisateur (horloge, météo)
  getWidgets: (userId, tabId) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (tabId) params.set('tabId', String(tabId));
    const qs = params.toString();
    return request(`/api/widgets${qs ? `?${qs}` : ''}`);
  },
  createWidget: (payload) => request('/api/widgets', { method: 'POST', body: payload }),
  updateWidget: (id, payload) => request(`/api/widgets/${id}`, { method: 'PATCH', body: payload }),
  deleteWidget: (id) => request(`/api/widgets/${id}`, { method: 'DELETE' }),
  searchWeatherCities: (q) => request(`/api/widgets/weather/search?q=${encodeURIComponent(q)}`),
  getWidgetWeather: (id, { refresh = false } = {}) => {
    const query = refresh ? '?refresh=1' : '';
    return request(`/api/widgets/${id}/weather${query}`);
  }
};