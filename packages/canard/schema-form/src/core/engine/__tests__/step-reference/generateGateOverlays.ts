import type { Schema } from './types';

/**
 * Place selectable facets on unpredictable target fields.
 * @param names - Candidate sibling field names.
 * @param pick - Reproducible draw below an exclusive bound.
 * @returns Host overlays and the facets authored in this form.
 */
export function generateGateOverlays(
  names: readonly string[],
  pick: (limit: number) => number,
): { allOf: Schema[]; features: string[] } {
  const allOf: Schema[] = [];
  const features: string[] = [];
  const selectedDefault = pick(100) < 72;
  const facets: { name: string; active: string; patch: Schema }[] = [
    {
      name: selectedDefault ? 'gate default reads default' : 'gate default',
      active: selectedDefault ? './selector === 1' : './mode === true',
      patch: { default: pick(7) + 10 },
    },
    {
      name: 'gate derived',
      active: './mode === true',
      patch: { controls: { derived: 'Number(../input ?? 0) + ' + pick(5) } },
    },
    {
      name: 'gate type',
      active: './mode === true',
      patch: { type: pick(2) ? 'number' : 'string' },
    },
    {
      name: 'gate injectTo',
      active: './mode === true',
      patch: { controls: { injectTo: 'v => ({ "../checkpoint": v ?? 0 })' } },
    },
  ];
  for (const { name, active, patch } of facets) {
    if (pick(100) >= 82) continue;
    const field = names[pick(names.length)];
    allOf.push({ controls: { active }, properties: { [field]: patch } });
    features.push(name);
    if (name === 'gate default reads default') features.push('gate default');
  }
  return { allOf, features };
}
