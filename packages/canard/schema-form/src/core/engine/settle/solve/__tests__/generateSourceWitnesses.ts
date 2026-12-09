import type {
  Operation,
  Schema,
} from '../../../__tests__/step-reference/types';

/** Observable source behavior exercised by one effective operation. */
type SourceWitness = 'union' | 'omitted' | 'growth' | 'lineage';

/**
 * Generate a small source history for one seed of the differential cohort.
 * @param seed - Controls container size, recursive value and scalar payloads
 * @returns One load and four writes, each isolating a source or lineage observation
 */
export const generateSourceWitnesses = (
  seed: number,
): {
  schema: Schema;
  operations: readonly { operation: Operation; witness?: SourceWitness }[];
} => {
  const sample = 2 + (seed % 9);
  const length = 1 + (seed % 3);
  const schema: Schema = {
    type: 'object',
    properties: {
      numeric: { type: 'boolean' },
      choice: { type: ['string', 'number'] },
      observedChoice: {
        type: 'number',
        controls: {
          derived: 'typeof ../choice === "number" ? ../choice + 1 : -1',
        },
      },
      empty: { type: 'string' },
      observedEmpty: {
        type: 'string',
        controls: {
          derived: '../empty === undefined ? "omitted" : "present"',
        },
      },
      count: { type: 'number' },
      rows: {
        type: 'array',
        items: { type: 'number' },
        controls: {
          derived: 'Array.from({ length: ../count }, (_, index) => index)',
        },
      },
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true
              ? {
                  '../tree': {
                    open: true,
                    next: { open: true, next: { value: sample } },
                  },
                }
              : {},
        },
      },
      tree: { $ref: '#/$defs/link' },
    },
    allOf: [
      {
        controls: { active: './numeric === true' },
        properties: { choice: { type: 'number' } },
      },
    ],
    $defs: {
      link: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          value: { type: 'number' },
          next: {
            $ref: '#/$defs/link',
            controls: { active: '../open === true' },
          },
        },
      },
    },
  };
  return {
    schema,
    operations: [
      {
        operation: {
          kind: 'load',
          value: {
            numeric: false,
            choice: String(sample),
            empty: String(seed),
            count: 0,
            trigger: false,
            tree: { open: false },
          },
        },
      },
      { operation: { path: '/numeric', value: true }, witness: 'union' },
      { operation: { path: '/empty', value: '' }, witness: 'omitted' },
      { operation: { path: '/count', value: length }, witness: 'growth' },
      { operation: { path: '/trigger', value: true }, witness: 'lineage' },
    ],
  };
};
