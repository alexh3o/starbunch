// Registre des langues d'interface supportées.
// Pour ajouter une langue : créer `<code >.json` dans ce dossier et l'ajouter ci-dessous.
export const SUPPORTED_LOCALES = [
  { code: 'en', bcp47: 'en-US', label: 'English', dir: 'ltr' },
  { code: 'fr', bcp47: 'fr-FR', label: 'Français', dir: 'ltr' }
];

export const DEFAULT_LOCALE = 'en';
export const FALLBACK_LOCALE = 'en';

const localeModules = import.meta.glob('./*.json', { eager: true });

export const MESSAGES = {};
for (const [path, mod] of Object.entries(localeModules)) {
  const match = path.match(/\.\/([^/]+)\.json$/);
  if (match) {
    MESSAGES[match[1]] = mod.default || mod;
  }
}

const LOCALE_MAP = new Map(SUPPORTED_LOCALES.map((item) => [item.code.toLowerCase(), item]));

export function normalizeLocale(code) {
  if (!code || typeof code !== 'string') return null;
  const trimmed = code.trim();
  if (!trimmed) return null;

  // Correspondance exacte (ex: 'fr', 'en', 'zh-CN')
  const exact = LOCALE_MAP.get(trimmed.toLowerCase());
  if (exact && MESSAGES[exact.code]) return exact.code;

  // Correspondance sur la langue principale (ex: 'fr-FR' -> 'fr', 'en-GB' -> 'en')
  const base = trimmed.split(/[-_]/)[0].toLowerCase();
  const baseMatch = LOCALE_MAP.get(base);
  if (baseMatch && MESSAGES[baseMatch.code]) return baseMatch.code;

  return null;
}

export function isSupportedLocale(code) {
  return normalizeLocale(code) !== null;
}

export function getLocaleMeta(code) {
  const normalized = normalizeLocale(code) || DEFAULT_LOCALE;
  return LOCALE_MAP.get(normalized.toLowerCase()) || SUPPORTED_LOCALES[0];
}
