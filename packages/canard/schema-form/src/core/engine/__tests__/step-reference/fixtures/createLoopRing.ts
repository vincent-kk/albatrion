import type { Schema } from '../types';

/**
 * Arrange a backwards-authored ring beside a derived array.
 * @param size - Number of gated scalar fields that admit one successor each.
 * @param readsAppearingChild - Whether the ring first reads a new dependency after array discovery.
 * @returns The schema and input with all ring sources held at one.
 */
export function createLoopRing(
  size: number,
  readsAppearingChild = false,
): {
  schema: { type: 'object'; properties: Record<string, Schema> };
  value: Record<string, number | boolean>;
} {
  const names = Array.from({ length: size }, (_, index) => `b${index + 1}`);
  const properties: Record<string, Schema> = {
    c: {
      type: 'number',
      controls: {
        derived:
          names.map((name) => `(../${name} ?? 0)`).join(' + ') +
          (readsAppearingChild ? ' + (../arr/0/x ?? 0) * 0' : ''),
      },
    },
  };
  for (const name of names.slice(1).reverse()) {
    const predecessor = Number(name.slice(1)) - 1;
    properties[name] = {
      type: 'number',
      controls: { active: `../b${predecessor} === 1` },
    };
  }
  properties.b1 = { type: 'number', controls: { active: '../c !== -1' } };
  properties.on = { type: 'boolean' };
  properties.arr = readsAppearingChild
    ? {
        type: 'array',
        items: {
          type: 'object',
          properties: { x: { type: 'number', controls: { derived: '0' } } },
        },
        controls: { derived: '../on ? [{}] : []' },
      }
    : {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '../on ? [0] : []' },
      };
  return {
    schema: { type: 'object', properties },
    value: { on: false, ...Object.fromEntries(names.map((name) => [name, 1])) },
  };
}
