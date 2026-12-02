import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import type { Operation, Schema } from './types';

/** Generated array workload, with the selected mechanism available for counting. */
interface ArrayForm {
  /** The authored declarations. */
  schema: Schema;
  /** Executable inputs, none expected to exhaust a budget. */
  operations: { operation: Operation }[];
  /** The distinguishing coverage profile. */
  features: string[];
}

/**
 * Add the three initialization array shapes to the generated form corpus.
 * @param seed - Reproducible seed whose congruence selects a shape.
 * @returns A form with a load and later edits to replay.
 */
export function generateArrayForm(seed: number): ArrayForm {
  const variation = Math.floor(seed / 3) % 3;
  if (seed % 3 === 0)
    return {
      schema: {
        type: 'object',
        properties: {
          rows: {
            default: [{ qty: 1 }],
            items: {
              properties: {
                qty: { type: JSON_VALUE_TYPES, default: 5 },
                price: { type: JSON_VALUE_TYPES, default: 10 },
              },
            },
          },
        },
      },
      operations: [
        {
          operation: {
            kind: 'load',
            value: [{}, { rows: [] }, { rows: [{ qty: seed }, {}] }][variation],
          },
        },
        { operation: { kind: 'push', path: '/rows', value: {} } },
        { operation: { path: '/rows/0/price', value: undefined } },
      ],
      features: ['array default with item defaults'],
    };
  if (seed % 3 === 1)
    return {
      schema: {
        type: 'object',
        properties: {
          tup: {
            prefixItems: [
              { type: 'string', default: 'a' },
              { type: 'number', default: 1 },
            ],
            items: { type: 'number', default: 4 },
          },
        },
      },
      operations: [
        {
          operation: {
            kind: 'load',
            value: [{}, { tup: ['z'] }, { tup: ['z', undefined, seed] }][
              variation
            ],
          },
        },
        { operation: { kind: 'push', path: '/tup', value: undefined } },
        { operation: { path: '/tup/0', value: 'edited' } },
        { operation: { kind: 'reset', path: '/tup/0' } },
      ],
      features: ['fixed tuple with list tail'],
    };
  return {
    schema: {
      type: 'object',
      properties: {
        t: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo:
              'v => typeof v === "number" ? ({ "/rows": [v, v + 1] }) : ({})',
          },
        },
        u: {
          type: JSON_VALUE_TYPES,
          controls: {
            injectTo:
              'v => typeof v === "number" ? ({ "/rows": [v, v + 2] }) : ({})',
          },
        },
        rows: { items: { type: 'number' } },
      },
    },
    operations: [
      {
        operation: {
          kind: 'load',
          value: [
            { t: seed, u: seed + 1 },
            { t: seed, u: seed + 1, rows: [] },
            { t: seed, u: seed + 1, rows: [1] },
          ][variation],
        },
      },
      { operation: { kind: 'remove', path: '/rows', index: 1 } },
      {
        operation: {
          kind: 'batch',
          writes: [
            { path: '/t', value: 2 },
            { path: '/u', value: 3 },
          ],
        },
      },
    ],
    features: ['whole array write on load'],
  };
}
