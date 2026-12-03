export const LANGUAGE_PRESETS = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' },
  { code: 'pt', label: 'Português' },
  { code: 'nl', label: 'Nederlands' },
  { code: 'ja', label: '日本語' },
  { code: 'zh', label: '中文' },
  { code: 'ar', label: 'العربية' },
  { code: 'ru', label: 'Русский' },
  { code: 'ko', label: '한국어' }
];

const LANGUAGE_MAP = new Map(LANGUAGE_PRESETS.map((l) => [l.code, l.label]));

export function formatLangCode(code) {
  return String(code || '').trim().toUpperCase();
}

export function getLanguageName(code) {
  const normalized = String(code || '').trim().toLowerCase();
  return LANGUAGE_MAP.get(normalized) || formatLangCode(normalized);
}
