import type { Schema } from '../../../../../__tests__/step-reference/types';

/**
 * Declare the same repeated position through two independently gated fragments.
 * @param left - Item declaration selected by a
 * @param right - Item declaration selected by b
 * @returns Form with two flags and a list
 */
export function itemAlternatives(left: Schema, right: Schema): Schema {
  return {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      list: {
        type: 'array',
        allOf: [left, right].map((items, index) => ({
          controls: { active: index === 0 ? '../a' : '../b' },
          items,
        })),
      },
    },
  };
}
