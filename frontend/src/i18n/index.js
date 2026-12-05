import { createI18n } from 'vue-i18n';
import {
  DEFAULT_LOCALE,
  FALLBACK_LOCALE,
  MESSAGES,
  getLocaleMeta,
  normalizeLocale
} from '../locales';

const LANG_STORAGE_KEY = 'starbunch_lang';

export function readStoredLocale() {
  try {
    return normalizeLocale(localStorage.getItem(LANG_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function detectBrowserLocale() {
  const stored = readStoredLocale();
  if (stored) return stored;

  if (typeof navigator !== 'undefined') {
    const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
    for (const candidate of candidates) {
      const normalized = normalizeLocale(candidate);
      if (normalized) return normalized;
    }
  }

  return DEFAULT_LOCALE;
}

function applyDocumentLocale(code) {
  if (typeof document === 'undefined') return;
  const meta = getLocaleMeta(code);
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir || 'ltr';
}

const initialLocale = detectBrowserLocale();
applyDocumentLocale(initialLocale);

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: FALLBACK_LOCALE,
  messages: MESSAGES,
  globalInjection: true,
  missingWarn: false,
  fallbackWarn: false
});

export function setAppLocale(code) {
  const normalized = normalizeLocale(code) || DEFAULT_LOCALE;
  i18n.global.locale.value = normalized;
  applyDocumentLocale(normalized);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, normalized);
  } catch {
    // Stockage local indisponible
  }
  return normalized;
}

export function getAppLocale() {
  return i18n.global.locale.value;
}

export function getAppBcp47() {
  return getLocaleMeta(getAppLocale()).bcp47;
}
