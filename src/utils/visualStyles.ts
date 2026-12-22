import type { LotStatusKey } from '../data/lots';

export interface StatusVisual {
  key: LotStatusKey;
  label: string;
  shortLabel: string;
  pinBg: string;
  pinBorder: string;
  pinText: string;
  badgeText: string;
  dotColor: string;
  textColor: string;
}

export const STATUS_VISUALS: Record<LotStatusKey, StatusVisual> = {
  vendida: {
    key: 'vendida',
    label: 'Vendida',
    shortLabel: 'Vend.',
    pinBg: '#DC2626',
    pinBorder: '#991B1B',
    pinText: '#FFFFFF',
    badgeText: 'Vendida',
    dotColor: '#DC2626',
    textColor: '#B91C1C',
  },
  disponivel: {
    key: 'disponivel',
    label: 'Disponível',
    shortLabel: 'Disp.',
    pinBg: '#16A34A',
    pinBorder: '#166534',
    pinText: '#FFFFFF',
    badgeText: 'Disponível',
    dotColor: '#16A34A',
    textColor: '#15803D',
  },
  bloqueada: {
    key: 'bloqueada',
    label: 'Bloqueada',
    shortLabel: 'Bloq.',
    pinBg: '#71717A',
    pinBorder: '#3F3F46',
    pinText: '#FFFFFF',
    badgeText: 'Bloqueada',
    dotColor: '#71717A',
    textColor: '#52525B',
  },
  reservada: {
    key: 'reservada',
    label: 'Reservada',
    shortLabel: 'Res.',
    pinBg: '#D97706',
    pinBorder: '#78350F',
    pinText: '#FFFFFF',
    badgeText: 'Reservada',
    dotColor: '#D97706',
    textColor: '#B45309',
  },
  sem_vinculo: {
    key: 'sem_vinculo',
    label: 'Sem vínculo',
    shortLabel: 'S/V',
    pinBg: '#FFFFFF',
    pinBorder: '#71717A',
    pinText: '#3F3F46',
    badgeText: 'Sem vínculo',
    dotColor: '#A1A1AA',
    textColor: '#71717A',
  },
};

const CATEGORICAL_SWATCHES = [
  { bg: '#0F4C81', border: '#082F49', text: '#FFFFFF' }, // Classic deep blue
  { bg: '#0D9488', border: '#115E59', text: '#FFFFFF' }, // Architectural teal
  { bg: '#B45309', border: '#78350F', text: '#FFFFFF' }, // Ochre amber
  { bg: '#334155', border: '#0F172A', text: '#FFFFFF' }, // Slate graphite
  { bg: '#15803D', border: '#14532D', text: '#FFFFFF' }, // Forest green
  { bg: '#7C2D12', border: '#431407', text: '#FFFFFF' }, // Warm rust
  { bg: '#1D4ED8', border: '#1E3A8A', text: '#FFFFFF' }, // Cobalt
  { bg: '#6D28D9', border: '#4C1D95', text: '#FFFFFF' }, // Deep plum
];

export function buildCategoryColorMap(values: string[]): Map<
  string,
  { bg: string; border: string; text: string }
> {
  const unique = Array.from(new Set(values.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, 'pt-BR', { numeric: true })
  );
  const map = new Map<string, { bg: string; border: string; text: string }>();
  unique.forEach((value, idx) => {
    map.set(value, CATEGORICAL_SWATCHES[idx % CATEGORICAL_SWATCHES.length]);
  });
  return map;
}
