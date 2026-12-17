import type { Schema } from '../../../../__tests__/step-reference/types';

/**
 * Declare the same named child through two independently gated parent fragments.
 * @param left - Declaration selected by a
 * @param right - Declaration selected by b
 * @returns Form with two flags and a numeric formula dependency
 */
export function namedAlternatives(left: Schema, right: Schema): Schema {
  return {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      seed: { type: 'number' },
    },
    allOf: [left, right].map((shared, index) => ({
      controls: { active: index === 0 ? './a' : './b' },
      properties: { shared },
    })),
  };
}
