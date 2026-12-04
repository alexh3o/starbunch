import { reactive, computed } from 'vue';
import { api } from '../api/client';

let toastTimer = null;
const THEME_STORAGE_KEY = 'starbunch_theme';

export const DEFAULT_UI_PREFERENCES = {
  card_radius: 16,
  tile_radius: 12,
  control_radius: 12,
  text_scale: 100,
  show_topbar_labels: true,
  sidebar_mode: 'always'
};

function normalizeRadius(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(32, Math.max(0, Math.round(n)));
}

function normalizeTextScale(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(135, Math.max(75, Math.round(n)));
}

export function normalizeUiPreferences(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const allowedSidebar = ['always', 'hidden', 'auto'];
  return {
    card_radius: normalizeRadius(src.card_radius, DEFAULT_UI_PREFERENCES.card_radius),
    tile_radius: normalizeRadius(src.tile_radius, DEFAULT_UI_PREFERENCES.tile_radius),
    control_radius: normalizeRadius(src.control_radius, DEFAULT_UI_PREFERENCES.control_radius),
    text_scale: normalizeTextScale(src.text_scale, DEFAULT_UI_PREFERENCES.text_scale),
    show_topbar_labels:
      src.show_topbar_labels === undefined ? DEFAULT_UI_PREFERENCES.show_topbar_labels : Boolean(src.show_topbar_labels),
    sidebar_mode: allowedSidebar.includes(src.sidebar_mode)
      ? src.sidebar_mode
      : DEFAULT_UI_PREFERENCES.sidebar_mode
  };
}

function readStoredTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export const store = reactive({
  loading: true,
  needsSetup: false,
  user: null,
  users: [],
  activeProfileId: null,
  tabs: [],
  activeTabId: null,
  categories: [],
  searchBoxes: [],
  rssCards: [],
  widgets: [],
  languageTags: [],
  loadingCategories: false,
  editMode: false,
  view: 'home',
  theme: readStoredTheme(),
  uiPreferences: { ...DEFAULT_UI_PREFERENCES },
  toast: null
});

export function applyUiPreferences(prefs) {
  const normalized = normalizeUiPreferences(prefs);
  store.uiPreferences = normalized;
  if (typeof document !== 'undefined') {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--sb-card-radius', `${normalized.card_radius}px`);
    rootStyle.setProperty('--sb-tile-radius', `${normalized.tile_radius}px`);
    rootStyle.setProperty('--sb-control-radius', `${normalized.control_radius}px`);
    rootStyle.fontSize = `${normalized.text_scale}%`;
  }
}

applyUiPreferences(DEFAULT_UI_PREFERENCES);

export async function saveUiPreferences(nextPrefs) {
  const normalized = normalizeUiPreferences(nextPrefs);
  applyUiPreferences(normalized);
  if (!store.user) return;
  const targetUserId = store.user.role === 'admin' && store.activeProfileId ? store.activeProfileId : store.user.id;
  const res = await api.updateMyPreferences({
    ui_preferences: normalized,
    user_id: targetUserId
  });
  if (res?.user) {
    if (res.user.id === store.user.id) {
      store.user = res.user;
    }
    const idx = store.users.findIndex((u) => u.id === res.user.id);
    if (idx !== -1) {
      store.users[idx] = res.user;
    }
    applyUiPreferences(res.user.ui_preferences);
  }
}

export function applyTheme(nextTheme) {
  const normalized = nextTheme === 'light' ? 'light' : 'dark';
  store.theme = normalized;
  document.documentElement.classList.toggle('dark', normalized === 'dark');
  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalized);
  } catch {
    // Ignorer les erreurs localStorage
  }
}

applyTheme(store.theme);

export async function toggleTheme() {
  const next = store.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  if (store.user) {
    try {
      const res = await api.updateMyPreferences({ theme: next });
      if (res?.user) {
        store.user = res.user;
      }
    } catch {
      // Ne pas bloquer le basculement visuel local si la sauvegarde échoue
    }
  }
}

export const isAdmin = computed(() => store.user?.role === 'admin');

export const activeProfile = computed(() => {
  if (!store.user) return null;
  if (store.user.role === 'admin' && store.users.length > 0) {
    return store.users.find((u) => u.id === store.activeProfileId) || store.user;
  }
  return store.user;
});

export const canEditCurrentProfile = computed(() => {
  if (!store.user) return false;
  if (store.user.role === 'admin') return true;
  return !store.user.is_locked;
});

export const canCreateSites = computed(() => {
  if (!store.user) return false;
  if (store.user.role === 'admin') return true;
  return !store.user.parental_control;
});

export function canEditCategory(category) {
  if (!store.user || !category) return false;
  if (store.user.role === 'admin') return true;
  if (store.user.is_locked) return false;
  if (category.is_shared) return false;
  return Number(category.user_id) === Number(store.user.id);
}

export function showToast(message, type = 'info') {
  if (toastTimer) clearTimeout(toastTimer);
  store.toast = { message, type };
  toastTimer = setTimeout(() => {
    store.toast = null;
  }, 3200);
}

export async function initApp() {
  store.loading = true;
  try {
    const status = await api.getAuthStatus();
    store.needsSetup = status.needsSetup;
    store.user = status.user;
    store.editMode = false;
    store.view = 'home';

    if (store.user) {
      applyTheme(store.user.theme || 'dark');
      applyUiPreferences(store.user.ui_preferences);
      store.activeProfileId = store.user.id;
      if (store.user.role === 'admin') {
        await loadUsers();
      }
      await loadTabs();
      await Promise.all([loadCategories(), loadSearchBoxes(), loadRssCards(), loadWidgets(), loadLanguageTags()]);
    }
  } catch (err) {
    showToast(err.message || 'Impossible de contacter le serveur.', 'error');
  } finally {
    store.loading = false;
  }
}

export async function loadUsers() {
  if (store.user?.role !== 'admin') return;
  const data = await api.getUsers();
  store.users = data.users;
  if (!store.users.some((u) => u.id === store.activeProfileId)) {
    store.activeProfileId = store.user.id;
  }
}

export async function loadTabs() {
  if (!store.user) return;
  try {
    const targetId = store.user.role === 'admin' ? store.activeProfileId : undefined;
    const data = await api.getTabs(targetId);
    store.tabs = data.tabs || [];
    if (!store.tabs.some((t) => t.id === store.activeTabId)) {
      store.activeTabId = store.tabs[0]?.id || null;
    }
  } catch {
    store.tabs = [];
    store.activeTabId = null;
  }
}

export async function selectTab(tabId) {
  const nextId = Number(tabId);
  if (!nextId) return;
  if (nextId === store.activeTabId) {
    store.view = 'home';
    return;
  }
  store.activeTabId = nextId;
  store.view = 'home';
  await Promise.all([loadCategories(), loadSearchBoxes(), loadRssCards(), loadWidgets()]);
}

export async function loadCategories() {
  if (!store.user) return;
  store.loadingCategories = true;
  try {
    const targetId = store.user.role === 'admin' ? store.activeProfileId : undefined;
    const data = await api.getCategories(targetId, store.activeTabId);
    store.categories = data.categories;
  } catch (err) {
    showToast(err.message || 'Erreur lors du chargement des liens.', 'error');
  } finally {
    store.loadingCategories = false;
  }
}

export async function loadLanguageTags() {
  if (!store.user) return;
  try {
    const data = await api.getLanguages();
    store.languageTags = data.languages || [];
  } catch {
    // Conserver la liste actuelle en cas d'erreur réseau transitoire
  }
}

export async function loadSearchBoxes() {
  if (!store.user) return;
  try {
    const targetId = store.user.role === 'admin' ? store.activeProfileId : undefined;
    const data = await api.getSearchBoxes(targetId, store.activeTabId);
    store.searchBoxes = data.searchBoxes || [];
  } catch {
    store.searchBoxes = [];
  }
}

export async function loadRssCards() {
  if (!store.user) return;
  try {
    const targetId = store.user.role === 'admin' ? store.activeProfileId : undefined;
    const data = await api.getRssCards(targetId, store.activeTabId);
    store.rssCards = data.rssCards || [];
  } catch {
    store.rssCards = [];
  }
}

export async function loadWidgets() {
  if (!store.user) return;
  try {
    const targetId = store.user.role === 'admin' ? store.activeProfileId : undefined;
    const data = await api.getWidgets(targetId, store.activeTabId);
    store.widgets = data.widgets || [];
  } catch {
    store.widgets = [];
  }
}

export async function selectProfile(userId) {
  if (store.user?.role !== 'admin') return;
  store.activeProfileId = Number(userId);
  store.activeTabId = null;
  applyUiPreferences(activeProfile.value?.ui_preferences);
  await loadTabs();
  await Promise.all([loadCategories(), loadSearchBoxes(), loadRssCards(), loadWidgets()]);
}

export async function handleAuthSuccess(user) {
  store.needsSetup = false;
  store.user = user;
  applyTheme(user.theme || 'dark');
  applyUiPreferences(user.ui_preferences);
  store.activeProfileId = user.id;
  store.activeTabId = null;
  store.editMode = false;
  store.view = 'home';
  if (user.role === 'admin') {
    await loadUsers();
  } else {
    store.users = [];
  }
  await loadTabs();
  await Promise.all([loadCategories(), loadSearchBoxes(), loadRssCards(), loadWidgets(), loadLanguageTags()]);
}

export async function logout() {
  try {
    await api.logout();
  } finally {
    store.user = null;
    store.users = [];
    store.tabs = [];
    store.activeTabId = null;
    store.categories = [];
    store.searchBoxes = [];
    store.rssCards = [];
    store.widgets = [];
    store.languageTags = [];
    store.activeProfileId = null;
    store.editMode = false;
    store.view = 'home';
    applyUiPreferences(DEFAULT_UI_PREFERENCES);
  }
}
