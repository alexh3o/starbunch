import { reactive, computed } from 'vue';
import { api } from '../api/client';
import { i18n, getAppLocale, setAppLocale, detectBrowserLocale } from '../i18n';

let toastTimer = null;
const THEME_STORAGE_KEY = 'starbunch_theme';
const NETWORK_MODE_STORAGE_KEY = 'starbunch_network_mode';
const SIDEBAR_MANUAL_OPEN_KEY = 'starbunch_sidebar_manual_open';

function readStoredSidebarManualOpen() {
  try {
    return localStorage.getItem(SIDEBAR_MANUAL_OPEN_KEY) !== 'false';
  } catch {
    return true;
  }
}

function readStoredNetworkMode() {
  try {
    const val = localStorage.getItem(NETWORK_MODE_STORAGE_KEY);
    if (val === 'lan' || val === 'remote' || val === 'auto') return val;
  } catch {
    // Ignorer les erreurs localStorage
  }
  return 'auto';
}

export const LIGHT_THEME_COLORS = [
  { value: 'pure_white', label: 'Blanc pur', hex: '#ffffff', rgb: '255, 255, 255' },
  { value: 'pearl_gray', label: 'Gris perle', hex: '#f1f5f9', rgb: '241, 245, 249' },
  { value: 'cream', label: 'Crème', hex: '#fdf8ee', rgb: '253, 248, 238' },
  { value: 'ice_blue', label: 'Bleu glacier', hex: '#eef6fc', rgb: '238, 246, 252' },
  { value: 'pale_sage', label: 'Vert sauge très pâle', hex: '#eef5f0', rgb: '238, 245, 240' },
  { value: 'powder_pink', label: 'Rose poudré', hex: '#fcf0f4', rgb: '252, 240, 244' }
];

export const DARK_THEME_COLORS = [
  { value: 'slate', label: 'Ardoise', hex: '#0f172a', rgb: '15, 23, 42' },
  { value: 'deep_black', label: 'Noir profond', hex: '#020617', rgb: '2, 6, 23' },
  { value: 'midnight_blue', label: 'Bleu nuit', hex: '#0b162c', rgb: '11, 22, 44' },
  { value: 'forest_green', label: 'Vert forêt', hex: '#0b1d17', rgb: '11, 29, 23' },
  { value: 'dark_burgundy', label: 'Bordeaux sombre', hex: '#220e16', rgb: '34, 14, 22' },
  { value: 'midnight_purple', label: 'Violet nuit', hex: '#191029', rgb: '25, 16, 41' }
];

const LIGHT_COLOR_MAP = Object.fromEntries(LIGHT_THEME_COLORS.map((c) => [c.value, c]));
const DARK_COLOR_MAP = Object.fromEntries(DARK_THEME_COLORS.map((c) => [c.value, c]));

export const DEFAULT_UI_PREFERENCES = {
  card_radius: 16,
  tile_radius: 12,
  control_radius: 12,
  text_scale: 100,
  show_topbar_labels: true,
  show_topbar_clock: false,
  topbar_clock_format: '24h',
  sidebar_mode: 'manual',
  light_bg_color: 'pearl_gray',
  light_card_color: 'pure_white',
  dark_bg_color: 'deep_black',
  dark_card_color: 'slate',
  light_card_opacity: 90,
  dark_card_opacity: 90,
  light_card_border_opacity: 100,
  dark_card_border_opacity: 100,
  light_card_blur: 0,
  dark_card_blur: 0,
  light_tile_opacity: 100,
  dark_tile_opacity: 100,
  light_tile_border_opacity: 100,
  dark_tile_border_opacity: 100,
  light_bars_opacity: 85,
  dark_bars_opacity: 85,
  light_bars_border_opacity: 100,
  dark_bars_border_opacity: 100,
  tile_hover_scale: 'none',
  large_tile_icons: false,
  light_bg_image: null,
  dark_bg_image: null,
  light_wallpaper_image: null,
  dark_wallpaper_image: null,
  light_bg_mode: 'pattern',
  dark_bg_mode: 'pattern',
  light_bg_image_opacity: 100,
  dark_bg_image_opacity: 100,
  bg_image_scale: 160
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

function normalizeCardOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(20, Math.round(n)));
}

function normalizeTileOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function normalizeBarsOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function normalizeBorderOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n)));
}

const TILE_HOVER_SCALE_MAP = {
  none: { mini: '1', small: '1', normal: '1', large: '1', xlarge: '1' },
  light: { mini: '1.07', small: '1.035', normal: '1.02', large: '1.018', xlarge: '1.015' },
  normal: { mini: '1.14', small: '1.07', normal: '1.035', large: '1.03', xlarge: '1.025' }
};

function normalizeBgImageFilename(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^[a-f0-9]{32}\.(png|jpg|gif|webp)$/i.test(trimmed) ? trimmed : null;
}

function normalizeBgImageOpacity(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(5, Math.round(n)));
}

function normalizeBgImageScale(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(512, Math.max(32, Math.round(n)));
}

function normalizeCardBlur(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(24, Math.max(0, Math.round(n)));
}

function normalizeBgMode(value) {
  return value === 'wallpaper' ? 'wallpaper' : 'pattern';
}

export function isHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim());
}

function hexToRgbString(hex) {
  const clean = hex.trim().slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function normalizeThemeColor(value, colorMap, fallback) {
  if (colorMap[value]) return value;
  if (isHexColor(value)) return value.trim().toLowerCase();
  return fallback;
}

export function resolveThemeColor(value, theme = 'light') {
  const colorMap = theme === 'light' ? LIGHT_COLOR_MAP : DARK_COLOR_MAP;
  const fallbackKey = theme === 'light' ? DEFAULT_UI_PREFERENCES.light_bg_color : DEFAULT_UI_PREFERENCES.dark_bg_color;
  if (colorMap[value]) {
    return { ...colorMap[value], isCustom: false };
  }
  if (isHexColor(value)) {
    const hex = value.trim().toLowerCase();
    return { value: hex, label: hex.toUpperCase(), hex, rgb: hexToRgbString(hex), isCustom: true };
  }
  return { ...colorMap[fallbackKey], isCustom: false };
}

export function normalizeUiPreferences(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const allowedSidebar = ['manual', 'hidden', 'auto'];
  const rawSidebarMode = src.sidebar_mode === 'always' ? 'manual' : src.sidebar_mode;
  return {
    card_radius: normalizeRadius(src.card_radius, DEFAULT_UI_PREFERENCES.card_radius),
    tile_radius: normalizeRadius(src.tile_radius, DEFAULT_UI_PREFERENCES.tile_radius),
    control_radius: normalizeRadius(src.control_radius, DEFAULT_UI_PREFERENCES.control_radius),
    text_scale: normalizeTextScale(src.text_scale, DEFAULT_UI_PREFERENCES.text_scale),
    show_topbar_labels:
      src.show_topbar_labels === undefined ? DEFAULT_UI_PREFERENCES.show_topbar_labels : Boolean(src.show_topbar_labels),
    show_topbar_clock:
      src.show_topbar_clock === undefined ? DEFAULT_UI_PREFERENCES.show_topbar_clock : Boolean(src.show_topbar_clock),
    topbar_clock_format: src.topbar_clock_format === '12h' ? '12h' : '24h',
    sidebar_mode: allowedSidebar.includes(rawSidebarMode)
      ? rawSidebarMode
      : DEFAULT_UI_PREFERENCES.sidebar_mode,
    light_bg_color: normalizeThemeColor(
      src.light_bg_color,
      LIGHT_COLOR_MAP,
      DEFAULT_UI_PREFERENCES.light_bg_color
    ),
    light_card_color: normalizeThemeColor(
      src.light_card_color,
      LIGHT_COLOR_MAP,
      DEFAULT_UI_PREFERENCES.light_card_color
    ),
    dark_bg_color: normalizeThemeColor(
      src.dark_bg_color,
      DARK_COLOR_MAP,
      DEFAULT_UI_PREFERENCES.dark_bg_color
    ),
    dark_card_color: normalizeThemeColor(
      src.dark_card_color,
      DARK_COLOR_MAP,
      DEFAULT_UI_PREFERENCES.dark_card_color
    ),
    light_card_opacity: normalizeCardOpacity(
      src.light_card_opacity ?? src.card_opacity,
      DEFAULT_UI_PREFERENCES.light_card_opacity
    ),
    dark_card_opacity: normalizeCardOpacity(
      src.dark_card_opacity ?? src.card_opacity,
      DEFAULT_UI_PREFERENCES.dark_card_opacity
    ),
    light_card_border_opacity: normalizeBorderOpacity(
      src.light_card_border_opacity,
      DEFAULT_UI_PREFERENCES.light_card_border_opacity
    ),
    dark_card_border_opacity: normalizeBorderOpacity(
      src.dark_card_border_opacity,
      DEFAULT_UI_PREFERENCES.dark_card_border_opacity
    ),
    light_card_blur: normalizeCardBlur(
      src.light_card_blur ?? src.card_blur,
      DEFAULT_UI_PREFERENCES.light_card_blur
    ),
    dark_card_blur: normalizeCardBlur(
      src.dark_card_blur ?? src.card_blur,
      DEFAULT_UI_PREFERENCES.dark_card_blur
    ),
    light_tile_opacity: normalizeTileOpacity(
      src.light_tile_opacity ?? src.tile_opacity,
      DEFAULT_UI_PREFERENCES.light_tile_opacity
    ),
    dark_tile_opacity: normalizeTileOpacity(
      src.dark_tile_opacity ?? src.tile_opacity,
      DEFAULT_UI_PREFERENCES.dark_tile_opacity
    ),
    light_tile_border_opacity: normalizeBorderOpacity(
      src.light_tile_border_opacity,
      DEFAULT_UI_PREFERENCES.light_tile_border_opacity
    ),
    dark_tile_border_opacity: normalizeBorderOpacity(
      src.dark_tile_border_opacity,
      DEFAULT_UI_PREFERENCES.dark_tile_border_opacity
    ),
    light_bars_opacity: normalizeBarsOpacity(
      src.light_bars_opacity ?? src.bars_opacity,
      DEFAULT_UI_PREFERENCES.light_bars_opacity
    ),
    dark_bars_opacity: normalizeBarsOpacity(
      src.dark_bars_opacity ?? src.bars_opacity,
      DEFAULT_UI_PREFERENCES.dark_bars_opacity
    ),
    light_bars_border_opacity: normalizeBorderOpacity(
      src.light_bars_border_opacity,
      DEFAULT_UI_PREFERENCES.light_bars_border_opacity
    ),
    dark_bars_border_opacity: normalizeBorderOpacity(
      src.dark_bars_border_opacity,
      DEFAULT_UI_PREFERENCES.dark_bars_border_opacity
    ),
    tile_hover_scale: TILE_HOVER_SCALE_MAP[src.tile_hover_scale]
      ? src.tile_hover_scale
      : DEFAULT_UI_PREFERENCES.tile_hover_scale,
    large_tile_icons:
      src.large_tile_icons === undefined ? DEFAULT_UI_PREFERENCES.large_tile_icons : Boolean(src.large_tile_icons),
    light_bg_image: normalizeBgImageFilename(src.light_bg_image),
    dark_bg_image: normalizeBgImageFilename(src.dark_bg_image),
    light_wallpaper_image: normalizeBgImageFilename(src.light_wallpaper_image),
    dark_wallpaper_image: normalizeBgImageFilename(src.dark_wallpaper_image),
    light_bg_mode: normalizeBgMode(src.light_bg_mode),
    dark_bg_mode: normalizeBgMode(src.dark_bg_mode),
    light_bg_image_opacity: normalizeBgImageOpacity(
      src.light_bg_image_opacity ?? src.bg_image_opacity,
      DEFAULT_UI_PREFERENCES.light_bg_image_opacity
    ),
    dark_bg_image_opacity: normalizeBgImageOpacity(
      src.dark_bg_image_opacity ?? src.bg_image_opacity,
      DEFAULT_UI_PREFERENCES.dark_bg_image_opacity
    ),
    bg_image_scale: normalizeBgImageScale(src.bg_image_scale, DEFAULT_UI_PREFERENCES.bg_image_scale)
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
  userTags: [],
  localAddresses: [],
  networkMode: readStoredNetworkMode(),
  loadingCategories: false,
  editMode: false,
  view: 'home',
  theme: readStoredTheme(),
  language: getAppLocale(),
  uiPreferences: { ...DEFAULT_UI_PREFERENCES },
  sidebarManualOpen: readStoredSidebarManualOpen(),
  sidebarHiddenOpen: false,
  sidebarAutoHovered: false,
  toast: null
});

export function setSidebarManualOpen(open) {
  const next = Boolean(open);
  store.sidebarManualOpen = next;
  try {
    localStorage.setItem(SIDEBAR_MANUAL_OPEN_KEY, next ? 'true' : 'false');
  } catch {
    // Ignorer les erreurs localStorage
  }
}

export function toggleSidebar() {
  const mode = store.uiPreferences?.sidebar_mode || 'manual';
  if (mode === 'manual') {
    setSidebarManualOpen(!store.sidebarManualOpen);
  } else if (mode === 'hidden') {
    store.sidebarHiddenOpen = !store.sidebarHiddenOpen;
  }
}

export function applyUiPreferences(prefs) {
  const normalized = normalizeUiPreferences(prefs);
  store.uiPreferences = normalized;
  if (typeof document !== 'undefined') {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--sb-card-radius', `${normalized.card_radius}px`);
    rootStyle.setProperty('--sb-tile-radius', `${normalized.tile_radius}px`);
    rootStyle.setProperty('--sb-control-radius', `${normalized.control_radius}px`);
    rootStyle.setProperty('--sb-light-bg-color', resolveThemeColor(normalized.light_bg_color, 'light').hex);
    rootStyle.setProperty('--sb-dark-bg-color', resolveThemeColor(normalized.dark_bg_color, 'dark').hex);
    rootStyle.setProperty('--sb-light-card-rgb', resolveThemeColor(normalized.light_card_color, 'light').rgb);
    rootStyle.setProperty('--sb-dark-card-rgb', resolveThemeColor(normalized.dark_card_color, 'dark').rgb);
    rootStyle.setProperty('--sb-light-card-opacity', (normalized.light_card_opacity / 100).toFixed(2));
    rootStyle.setProperty('--sb-dark-card-opacity', (normalized.dark_card_opacity / 100).toFixed(2));
    rootStyle.setProperty(
      '--sb-light-card-border-opacity',
      (normalized.light_card_border_opacity / 100).toFixed(2)
    );
    rootStyle.setProperty(
      '--sb-dark-card-border-opacity',
      (normalized.dark_card_border_opacity / 100).toFixed(2)
    );
    rootStyle.setProperty('--sb-light-card-blur', `${normalized.light_card_blur}px`);
    rootStyle.setProperty('--sb-dark-card-blur', `${normalized.dark_card_blur}px`);
    rootStyle.setProperty('--sb-light-tile-opacity', (normalized.light_tile_opacity / 100).toFixed(2));
    rootStyle.setProperty('--sb-dark-tile-opacity', (normalized.dark_tile_opacity / 100).toFixed(2));
    rootStyle.setProperty(
      '--sb-light-tile-border-opacity',
      (normalized.light_tile_border_opacity / 100).toFixed(2)
    );
    rootStyle.setProperty(
      '--sb-dark-tile-border-opacity',
      (normalized.dark_tile_border_opacity / 100).toFixed(2)
    );
    rootStyle.setProperty('--sb-light-bars-opacity', (normalized.light_bars_opacity / 100).toFixed(2));
    rootStyle.setProperty('--sb-dark-bars-opacity', (normalized.dark_bars_opacity / 100).toFixed(2));
    rootStyle.setProperty(
      '--sb-light-bars-border-opacity',
      (normalized.light_bars_border_opacity / 100).toFixed(2)
    );
    rootStyle.setProperty(
      '--sb-dark-bars-border-opacity',
      (normalized.dark_bars_border_opacity / 100).toFixed(2)
    );
    rootStyle.setProperty(
      '--sb-light-tile-hover-opacity',
      Math.min(1, normalized.light_tile_opacity / 100 + 0.12).toFixed(2)
    );
    rootStyle.setProperty(
      '--sb-dark-tile-hover-opacity',
      Math.min(1, normalized.dark_tile_opacity / 100 + 0.12).toFixed(2)
    );
    const hoverScales = TILE_HOVER_SCALE_MAP[normalized.tile_hover_scale] || TILE_HOVER_SCALE_MAP.none;
    rootStyle.setProperty('--sb-tile-hover-scale-mini', hoverScales.mini);
    rootStyle.setProperty('--sb-tile-hover-scale-small', hoverScales.small);
    rootStyle.setProperty('--sb-tile-hover-scale-normal', hoverScales.normal);
    rootStyle.setProperty('--sb-tile-hover-scale-large', hoverScales.large);
    rootStyle.setProperty('--sb-tile-hover-scale-xlarge', hoverScales.xlarge);
    const lightImageFile =
      normalized.light_bg_mode === 'wallpaper' ? normalized.light_wallpaper_image : normalized.light_bg_image;
    const darkImageFile =
      normalized.dark_bg_mode === 'wallpaper' ? normalized.dark_wallpaper_image : normalized.dark_bg_image;
    rootStyle.setProperty(
      '--sb-light-bg-image',
      lightImageFile ? `url('/api/media/backgrounds/${lightImageFile}')` : 'none'
    );
    rootStyle.setProperty(
      '--sb-dark-bg-image',
      darkImageFile ? `url('/api/media/backgrounds/${darkImageFile}')` : 'none'
    );
    rootStyle.setProperty(
      '--sb-light-bg-repeat',
      normalized.light_bg_mode === 'wallpaper' ? 'no-repeat' : 'repeat'
    );
    rootStyle.setProperty(
      '--sb-light-bg-position',
      normalized.light_bg_mode === 'wallpaper' ? 'center' : '0 0'
    );
    rootStyle.setProperty(
      '--sb-light-bg-size',
      normalized.light_bg_mode === 'wallpaper' ? 'cover' : `${normalized.bg_image_scale}px auto`
    );
    rootStyle.setProperty(
      '--sb-dark-bg-repeat',
      normalized.dark_bg_mode === 'wallpaper' ? 'no-repeat' : 'repeat'
    );
    rootStyle.setProperty(
      '--sb-dark-bg-position',
      normalized.dark_bg_mode === 'wallpaper' ? 'center' : '0 0'
    );
    rootStyle.setProperty(
      '--sb-dark-bg-size',
      normalized.dark_bg_mode === 'wallpaper' ? 'cover' : `${normalized.bg_image_scale}px auto`
    );
    rootStyle.setProperty('--sb-light-bg-image-opacity', (normalized.light_bg_image_opacity / 100).toFixed(2));
    rootStyle.setProperty('--sb-dark-bg-image-opacity', (normalized.dark_bg_image_opacity / 100).toFixed(2));
    rootStyle.setProperty('--sb-bg-image-size', `${normalized.bg_image_scale}px`);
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

export function applyLanguage(nextLang) {
  const normalized = setAppLocale(nextLang);
  store.language = normalized;
  return normalized;
}

export async function changeLanguage(nextLang) {
  const normalized = applyLanguage(nextLang);
  if (store.user) {
    try {
      const res = await api.updateMyPreferences({ language: normalized });
      if (res?.user) {
        store.user = res.user;
      }
    } catch {
      // Ne pas bloquer le changement visuel local si la sauvegarde échoue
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

// Vérifie si l'URL courante du navigateur correspond à l'une des adresses locales configurées
export function matchesLocalAddressEntry(entry) {
  if (typeof window === 'undefined') return false;
  const cleaned = String(entry || '').trim().toLowerCase().replace(/\/+$/, '');
  if (!cleaned) return false;

  const currentHostname = (window.location.hostname || '').toLowerCase();
  const currentHost = (window.location.host || '').toLowerCase();
  const currentOrigin = (window.location.origin || '').toLowerCase();

  if (/^https?:\/\//.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      if (parsed.port) {
        return parsed.origin.toLowerCase() === currentOrigin;
      }
      return (
        parsed.protocol.toLowerCase() === window.location.protocol.toLowerCase() &&
        parsed.hostname.toLowerCase() === currentHostname
      );
    } catch {
      return false;
    }
  }

  if (cleaned.includes(':') && !cleaned.startsWith('[')) {
    return cleaned === currentHost;
  }

  return cleaned === currentHostname;
}

export const detectedIsLan = computed(() =>
  (store.localAddresses || []).some((entry) => matchesLocalAddressEntry(entry))
);

export const isLanConnection = computed(() => {
  if (store.networkMode === 'lan') return true;
  if (store.networkMode === 'remote') return false;
  return detectedIsLan.value;
});

export function cycleNetworkMode() {
  const next =
    store.networkMode === 'auto'
      ? 'lan'
      : store.networkMode === 'lan'
        ? 'remote'
        : 'auto';
  store.networkMode = next;
  try {
    localStorage.setItem(NETWORK_MODE_STORAGE_KEY, next);
  } catch {
    // Ignorer les erreurs localStorage
  }
  return next;
}

export function resolveItemUrl(item) {
  if (!item) return null;
  if (isLanConnection.value) {
    return item.lan_url || item.url || null;
  }
  return item.url || null;
}

export function isItemAvailableOnCurrentNetwork(item) {
  return Boolean(resolveItemUrl(item));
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
    store.localAddresses = Array.isArray(status.local_addresses) ? status.local_addresses : [];
    store.editMode = false;
    store.view = 'home';

    if (store.user) {
      applyTheme(store.user.theme || 'dark');
      applyLanguage(store.user.language || detectBrowserLocale());
      applyUiPreferences(store.user.ui_preferences);
      store.activeProfileId = store.user.id;
      if (store.user.role === 'admin') {
        await loadUsers();
      }
      await loadTabs();
      await Promise.all([
    loadCategories(),
    loadSearchBoxes(),
    loadRssCards(),
    loadWidgets(),
    loadLanguageTags(),
    loadUserTags(),
    loadLocalAddresses()
  ]);
    }
  } catch (err) {
    showToast(err.message || i18n.global.t('errors.serverUnreachable'), 'error');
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
    showToast(err.message || i18n.global.t('errors.loadLinksFailed'), 'error');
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

export async function loadUserTags() {
  if (!store.user) return;
  try {
    const targetId = store.user.role === 'admin' ? store.activeProfileId : undefined;
    const data = await api.getTags(targetId);
    store.userTags = data.tags || [];
  } catch {
    // Conserver la liste actuelle en cas d'erreur réseau transitoire
  }
}

export async function loadLocalAddresses() {
  if (!store.user) return;
  try {
    const data = await api.getLocalAddresses();
    store.localAddresses = Array.isArray(data.local_addresses) ? data.local_addresses : [];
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
  await Promise.all([loadCategories(), loadSearchBoxes(), loadRssCards(), loadWidgets(), loadUserTags()]);
}

export async function handleAuthSuccess(user) {
  store.needsSetup = false;
  store.user = user;
  applyTheme(user.theme || 'dark');
  applyLanguage(user.language || detectBrowserLocale());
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
  await Promise.all([
    loadCategories(),
    loadSearchBoxes(),
    loadRssCards(),
    loadWidgets(),
    loadLanguageTags(),
    loadLocalAddresses()
  ]);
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
    store.localAddresses = [];
    store.activeProfileId = null;
    store.editMode = false;
    store.view = 'home';
    applyUiPreferences(DEFAULT_UI_PREFERENCES);
  }
}
