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
    const message = data?.error || `Erreur serveur (${response.status})`;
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

  // Users
  getUsers: () => request('/api/users'),
  createUser: (payload) => request('/api/users', { method: 'POST', body: payload }),
  updateUser: (id, payload) => request(`/api/users/${id}`, { method: 'PATCH', body: payload }),
  deleteUser: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),
  updateMyPreferences: (payload) =>
    request('/api/users/me/preferences', { method: 'PATCH', body: payload }),
  setTileSize: (payload) =>
    request('/api/users/tile-size', { method: 'PUT', body: payload }),
  setCategoryTileSize: (payload) =>
    request('/api/users/category-tile-size', { method: 'PUT', body: payload }),

  // Categories
  getCategories: (userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/categories${query}`);
  },
  createCategory: (payload) => request('/api/categories', { method: 'POST', body: payload }),
  updateCategory: (id, payload) =>
    request(`/api/categories/${id}`, { method: 'PATCH', body: payload }),
  deleteCategory: (id) => request(`/api/categories/${id}`, { method: 'DELETE' }),
  reorderCategories: (orderedIds) =>
    request('/api/categories/reorder', { method: 'PUT', body: { orderedIds } }),
  setCategoryVisibility: (id, payload) =>
    request(`/api/categories/${id}/visibility`, { method: 'PUT', body: payload }),
  addSharedCategoryToPage: (id, userId) =>
    request(`/api/categories/${id}/add-to-page`, { method: 'POST', body: { user_id: userId } }),
  removeSharedCategoryFromPage: (id, userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/categories/${id}/from-page${query}`, { method: 'DELETE' });
  },

  // Links
  createLink: (payload) => request('/api/links', { method: 'POST', body: payload }),
  updateLink: (id, payload) => request(`/api/links/${id}`, { method: 'PATCH', body: payload }),
  deleteLink: (id) => request(`/api/links/${id}`, { method: 'DELETE' }),
  reorderLinks: (items) => request('/api/links/reorder', { method: 'PUT', body: { items } }),

  // Catalogue de sites (admin)
  getSites: () => request('/api/sites'),
  createSite: (payload) => request('/api/sites', { method: 'POST', body: payload }),
  bulkImportSites: (payload) => request('/api/sites/bulk', { method: 'POST', body: payload }),
  bulkUpdateSitesAge: (payload) => request('/api/sites/bulk-age', { method: 'PATCH', body: payload }),
  updateSite: (id, payload) => request(`/api/sites/${id}`, { method: 'PATCH', body: payload }),
  deleteSite: (id) => request(`/api/sites/${id}`, { method: 'DELETE' }),

  // Sélection et ordre des sites visibles par profil
  getAvailableSites: (userId, { rss } = {}) => {
    const params = new URLSearchParams();
    if (userId) params.set('userId', String(userId));
    if (rss) params.set('rss', '1');
    const qs = params.toString();
    return request(`/api/sites/available${qs ? `?${qs}` : ''}`);
  },
  saveSiteSelection: (payload) => request('/api/sites/selection', { method: 'PUT', body: payload }),
  reorderSites: (payload) => request('/api/sites/reorder', { method: 'PUT', body: payload }),

  // Gestion des catégories partagées (admin)
  getManagedCategories: () => request('/api/categories/manage'),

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
  getSearchBoxes: (userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/search-boxes${query}`);
  },
  createSearchBox: (payload) => request('/api/search-boxes', { method: 'POST', body: payload }),
  deleteSearchBox: (id) => request(`/api/search-boxes/${id}`, { method: 'DELETE' }),

  // Cartes RSS utilisateur
  getRssCards: (userId) => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return request(`/api/rss-cards${query}`);
  },
  createRssCard: (payload) => request('/api/rss-cards', { method: 'POST', body: payload }),
  deleteRssCard: (id) => request(`/api/rss-cards/${id}`, { method: 'DELETE' }),
  getRssCardItems: (id, { refresh = false } = {}) => {
    const query = refresh ? '?refresh=1' : '';
    return request(`/api/rss-cards/${id}/items${query}`);
  }
};