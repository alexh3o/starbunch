import * as LucideIcons from 'lucide-vue-next';

/**
 * Résout un nom d'icône Lucide (ex: "Gamepad2", "film", "folder-kanban").
 * Retourne null si la chaîne est vide ou correspond à un emoji / texte non-Lucide.
 */
export function resolveLucideIcon(name) {
  const raw = String(name || '').trim();
  if (!raw || !/^[a-zA-Z0-9_-]+$/.test(raw)) return null;
  if (LucideIcons[raw]) return LucideIcons[raw];
  const pascal = raw
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  if (LucideIcons[pascal]) return LucideIcons[pascal];
  const lower = raw.toLowerCase();
  const match = Object.keys(LucideIcons).find((k) => k.toLowerCase() === lower);
  return match ? LucideIcons[match] : null;
}

export function isLucideIconName(name) {
  return Boolean(resolveLucideIcon(name));
}
