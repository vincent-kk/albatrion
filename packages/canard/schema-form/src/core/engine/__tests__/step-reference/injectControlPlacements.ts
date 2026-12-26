import type { DefaultPlacement } from './defaultPlacements';
import type { Schema } from './types';

/**
 * Place two injections in competing control groups for one source field.
 * @param first - One authored placement.
 * @param second - The other authored placement.
 * @returns Form whose callbacks would write the same target if both were admitted.
 */
export function injectControlPlacements(
  first: DefaultPlacement,
  second: DefaultPlacement,
): Schema {
  const placements = [first, second];
  const node = () => ({ '../target': 'node' });
  const fields = () => ({ '../target': 'fields' });
  const fragment = () => ({ '../target': 'fragment' });
  return {
    type: 'object',
    properties: {
      source: {
        type: 'string',
        ...(placements.includes('node') && { controls: { inject: node } }),
      },
      target: { type: 'string' },
    },
    ...(placements.includes('fields') && {
      controls: {
        fields: [{ targets: ['source'], controls: { inject: fields } }],
      },
    }),
    ...(placements.includes('fragment') && {
      allOf: [
        {
          controls: { active: true, inject: fragment },
          properties: { source: { type: 'string' } },
        },
      ],
    }),
  };
}

/** Two legal field declarations aim at the same injected target. */
export const fieldInjectionPair = {
  type: 'object',
  properties: {
    source: {
      type: 'string',
      controls: { inject: () => ({ '../target': 'node' }) },
    },
    target: { type: 'string' },
  },
  allOf: [
    {
      controls: { active: 'true' },
      properties: {
        source: {
          controls: {
            inject: () => ({ '../target': 'fragment property' }),
          },
        },
      },
    },
  ],
};
