import type { Schema } from '../types';

/**
 * Model a decision tree filled by its own recursive defaults or caller data.
 * @param fill - Authoured node default, individual branch defaults, or supplied shape.
 * @returns A binary recursive template with the selected kind of fill.
 */
export function causalBudgetDecision(
  fill: 'node' | 'branch' | 'supplied',
): Schema {
  const ref = { $ref: '#/$defs/node' };
  const edge = fill === 'branch' ? { ...ref, default: {} } : ref;
  return {
    ...ref,
    $defs: {
      node: {
        type: 'object',
        ...(fill === 'node' && { default: { left: {}, right: {} } }),
        properties: {
          left: edge,
          right: edge,
          ...(fill === 'supplied' && { score: { type: 'number', default: 1 } }),
        },
      },
    },
  };
}
