export interface TagColorConfig {
  name: string;
  bg: string;
  text: string;
  border: string;
  dot: string;
  badge: string;
}

export const PRESET_NOTE_TAGS: TagColorConfig[] = [
  {
    name: 'General',
    bg: 'bg-surface-sunken',
    text: 'text-slate-700 dark:text-[#C3C8CD]',
    border: 'border-slate-200 dark:border-[#3B4045]',
    dot: 'bg-slate-400',
    badge: 'bg-surface-sunken text-slate-700 dark:text-[#C3C8CD] border-slate-200 dark:border-[#3B4045]',
  },
  {
    name: 'Clínico',
    bg: 'bg-blue-50 dark:bg-[#1B2432]',
    text: 'text-blue-700 dark:text-[#A9C6E4]',
    border: 'border-blue-200 dark:border-[#2E4055]',
    dot: 'bg-blue-500',
    badge: 'bg-blue-50 dark:bg-[#1B2432] text-blue-700 dark:text-[#A9C6E4] border-blue-200 dark:border-[#2E4055]',
  },
  {
    name: 'Alerta',
    bg: 'bg-rose-50 dark:bg-[#2E1F1D]',
    text: 'text-rose-700 dark:text-[#E8A8A0]',
    border: 'border-rose-200 dark:border-[#523130]',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 dark:bg-[#2E1F1D] text-rose-700 dark:text-[#E8A8A0] border-rose-200 dark:border-[#523130]',
  },
  {
    name: 'Seguimiento',
    bg: 'bg-amber-50 dark:bg-[#2B2417]',
    text: 'text-amber-700 dark:text-[#E5C489]',
    border: 'border-amber-200 dark:border-[#4C3F25]',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 dark:bg-[#2B2417] text-amber-700 dark:text-[#E5C489] border-amber-200 dark:border-[#4C3F25]',
  },
  {
    name: 'Observación',
    bg: 'bg-purple-50 dark:bg-[#251E30]',
    text: 'text-purple-700 dark:text-[#C9B4E8]',
    border: 'border-purple-200 dark:border-[#43345A]',
    dot: 'bg-purple-500',
    badge: 'bg-purple-50 dark:bg-[#251E30] text-purple-700 dark:text-[#C9B4E8] border-purple-200 dark:border-[#43345A]',
  },
  {
    name: 'Tratamiento',
    bg: 'bg-emerald-50 dark:bg-[#1B2A21]',
    text: 'text-emerald-700 dark:text-[#A6D8BC]',
    border: 'border-emerald-200 dark:border-[#2F5040]',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 dark:bg-[#1B2A21] text-emerald-700 dark:text-[#A6D8BC] border-emerald-200 dark:border-[#2F5040]',
  },
  {
    name: 'Familiar',
    bg: 'bg-teal-50 dark:bg-[#172A27]',
    text: 'text-teal-700 dark:text-[#9FD3C6]',
    border: 'border-teal-200 dark:border-[#2C4A44]',
    dot: 'bg-teal-500',
    badge: 'bg-teal-50 dark:bg-[#172A27] text-teal-700 dark:text-[#9FD3C6] border-teal-200 dark:border-[#2C4A44]',
  },
  {
    name: 'Administrativo',
    bg: 'bg-indigo-50 dark:bg-[#1D2133]',
    text: 'text-indigo-700 dark:text-[#B3BAE8]',
    border: 'border-indigo-200 dark:border-[#343A5C]',
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-50 dark:bg-[#1D2133] text-indigo-700 dark:text-[#B3BAE8] border-indigo-200 dark:border-[#343A5C]',
  },
];

export function normalizeTagName(value: string, knownTags: string[] = []): string {
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (!normalized) return '';

  const key = normalized.toLocaleLowerCase();
  const preset = PRESET_NOTE_TAGS.find((tag) => tag.name.toLocaleLowerCase() === key);
  if (preset) return preset.name;

  const known = knownTags.find((tag) => tag.trim().replace(/\s+/g, ' ').toLocaleLowerCase() === key);
  return known ? known.trim().replace(/\s+/g, ' ') : normalized;
}

const FALLBACK_PALETTES = [
  { bg: 'bg-cyan-50 dark:bg-[#172A27]', text: 'text-cyan-700 dark:text-[#9FD3C6]', border: 'border-cyan-200 dark:border-[#2C4A44]', dot: 'bg-cyan-500' },
  { bg: 'bg-fuchsia-50 dark:bg-[#251E30]', text: 'text-fuchsia-700 dark:text-[#C9B4E8]', border: 'border-fuchsia-200 dark:border-[#43345A]', dot: 'bg-fuchsia-500' },
  { bg: 'bg-lime-50 dark:bg-[#242B18]', text: 'text-lime-700 dark:text-[#C6DA92]', border: 'border-lime-200 dark:border-[#414E2B]', dot: 'bg-lime-500' },
  { bg: 'bg-sky-50 dark:bg-[#1B2432]', text: 'text-sky-700 dark:text-[#A9C6E4]', border: 'border-sky-200 dark:border-[#2E4055]', dot: 'bg-sky-500' },
  { bg: 'bg-orange-50 dark:bg-[#2C2217]', text: 'text-orange-700 dark:text-[#E8B291]', border: 'border-orange-200 dark:border-[#55392B]', dot: 'bg-orange-500' },
];

export function getTagConfig(tagName?: string | null): TagColorConfig {
  if (!tagName || !tagName.trim()) {
    return PRESET_NOTE_TAGS[0];
  }

  const cleanName = tagName.trim();
  const found = PRESET_NOTE_TAGS.find(
    (t) => t.name.toLowerCase() === cleanName.toLowerCase(),
  );

  if (found) {
    return found;
  }

  // Hash custom tag to deterministic palette
  let hash = 0;
  for (let i = 0; i < cleanName.length; i++) {
    hash = cleanName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % FALLBACK_PALETTES.length;
  const p = FALLBACK_PALETTES[idx];

  return {
    name: cleanName,
    bg: p.bg,
    text: p.text,
    border: p.border,
    dot: p.dot,
    badge: `${p.bg} ${p.text} ${p.border}`,
  };
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
