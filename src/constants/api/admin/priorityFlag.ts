export type PriorityFlag = 'GREEN' | 'YELLOW' | 'RED';

export interface PriorityFlagMeta {
  level: PriorityFlag;
  label: 'Biasa' | 'Penting' | 'Terpenting';
  color: 'green' | 'yellow' | 'red';
  hex: '#22C55E' | '#F59E0B' | '#EF4444';
}

export const PRIORITY_FLAG_OPTIONS: PriorityFlagMeta[] = [
  { level: 'GREEN', label: 'Biasa', color: 'green', hex: '#22C55E' },
  { level: 'YELLOW', label: 'Penting', color: 'yellow', hex: '#F59E0B' },
  { level: 'RED', label: 'Terpenting', color: 'red', hex: '#EF4444' },
];

export function getPriorityFlagMeta(flag?: string | null): PriorityFlagMeta {
  const upper = (flag || 'GREEN').toUpperCase();
  if (upper === 'RED' || upper === '3') return PRIORITY_FLAG_OPTIONS[2];
  if (upper === 'YELLOW' || upper === 'ORANGE' || upper === '2') return PRIORITY_FLAG_OPTIONS[1];
  return PRIORITY_FLAG_OPTIONS[0];
}

export function normalizePriorityFlag(
  rawFlag?: unknown,
  rawMeta?: Partial<PriorityFlagMeta> | null
): PriorityFlagMeta {
  if (rawMeta && rawMeta.level && rawMeta.hex && rawMeta.label) {
    return rawMeta as PriorityFlagMeta;
  }
  if (typeof rawFlag === 'string') {
    return getPriorityFlagMeta(rawFlag);
  }
  if (rawFlag && typeof rawFlag === 'object' && 'type' in rawFlag) {
    return getPriorityFlagMeta(String((rawFlag as { type?: string }).type));
  }
  return PRIORITY_FLAG_OPTIONS[0];
}
