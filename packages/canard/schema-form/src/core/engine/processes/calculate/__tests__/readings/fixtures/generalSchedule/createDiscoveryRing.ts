import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';
import type { Schema } from '../../../../../../__tests__/step-reference/types';

/**
 * Build an authored reverse-order ring beside an independently derived array.
 * @param size - Number of held gate members feeding the total
 * @returns A discovery and rollback history at the given ring length
 */
export function createDiscoveryRing(size: number): ProbeForm {
  const terms = Array.from({ length: size }, (_, index) => '../b' + (index + 1));
  const properties: Record<string, Schema> = {
    total: {
      type: 'number',
      controls: { derived: terms.map((term) => `(${term} ?? 0)`).join(' + ') },
    },
  };
  const data: Record<string, unknown> = { grow: false, items: [], other: 0 };
  for (let index = size; index > 1; index--) {
    properties['b' + index] = {
      type: 'number',
      controls: { active: `../b${index - 1} === 1` },
    };
    data['b' + index] = 1;
  }
  properties.b1 = { type: 'number', controls: { active: '../total !== -1' } };
  properties.grow = { type: 'boolean' };
  properties.other = { type: 'number' };
  properties.items = {
    type: 'array',
    items: { type: 'number' },
    controls: { derived: '../grow ? [0] : []' },
  };
  data.b1 = 1;
  return {
    name: `${size}-gate ring and independent extent discovery`,
    schema: { type: 'object', properties },
    data,
    operations: [
      { path: '/other', value: 1 },
      { path: '/grow', value: true },
      { path: '/grow', value: false },
      { kind: 'reset', path: '/items' },
    ],
  };
}
