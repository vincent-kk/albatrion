import type { Schema } from './types';

/** Positions for a default controlling the same child. */
export type DefaultPlacement = 'node' | 'fields' | 'fragment';

/**
 * Create a form with two competing defaults on one child.
 * @param first - One authored position.
 * @param second - The other authored position.
 * @returns The form loaded with an empty target.
 */
export function defaultPlacements(
  first: DefaultPlacement,
  second: DefaultPlacement,
): Schema {
  const positions = [first, second];
  return {
    type: 'object',
    ...(positions.includes('fields') && {
      controls: {
        fields: [{ targets: ['value'], controls: { default: 'fields' } }],
      },
    }),
    properties: {
      value: {
        type: 'string',
        ...(positions.includes('node') && { controls: { default: 'node' } }),
      },
    },
    ...(positions.includes('fragment') && {
      allOf: [
        {
          controls: { active: 'true', default: 'fragment' },
          properties: { value: { type: 'string' } },
        },
      ],
    }),
  };
}
