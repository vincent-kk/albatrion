import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';
import type { Operation, Result, Schema } from './types';
import { item } from './fixtures/defaultBudget.setup';

/** Self-reading array grows after every item has received its default. */
const appendRow =
  '[...(../rows ?? []).map(r => r ?? {}), ...((../rows ?? []).every(r => r?.x === 1) ? [{}] : [])]';

/** Other growth forms and the default declaration they repeat. */
const growth: readonly {
  name: string;
  schema: Schema;
  operations: Operation[];
  exhausted: string;
  checkpoint: unknown;
}[] = [
  {
    name: 'self-reading array at load',
    schema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: item, controls: { derived: appendRow } },
      },
    },
    operations: [{ kind: 'load', value: {} }],
    exhausted: '/rows/64/x',
    checkpoint: { rows: [{}] },
  },
  {
    name: 'self-reading array after a caller write',
    schema: {
      type: 'object',
      properties: {
        go: { type: JSON_VALUE_TYPES },
        rows: {
          type: 'array',
          items: item,
          controls: {
            derived: '../go !== true ? (../rows ?? []) : ' + appendRow,
          },
        },
      },
    },
    operations: [
      { kind: 'load', value: { go: false } },
      { path: '/go', value: true },
    ],
    exhausted: '/rows/64/x',
    checkpoint: { go: true, rows: [{}] },
  },
  {
    name: 'mutual counter and array formulas',
    schema: {
      type: 'object',
      properties: {
        n: {
          type: JSON_VALUE_TYPES,
          controls: {
            derived: '(../rows ?? []).filter(r => r?.x === 1).length + 1',
          },
        },
        rows: {
          type: 'array',
          items: item,
          controls: {
            derived: 'Array.from({ length: ../n ?? 1 }, (_, i) => ({}))',
          },
        },
      },
    },
    operations: [{ kind: 'load', value: {} }],
    exhausted: '/rows/64/x',
    checkpoint: { n: 1, rows: [{}] },
  },
  {
    name: 'mutual formulas that keep their array items',
    schema: {
      type: 'object',
      properties: {
        n: {
          type: JSON_VALUE_TYPES,
          controls: {
            derived: '(../rows ?? []).filter(r => r?.x === 1).length + 1',
          },
        },
        rows: {
          type: 'array',
          items: item,
          controls: {
            derived:
              'Array.from({ length: ../n ?? 1 }, (_, i) => (../rows ?? [])[i] ?? {})',
          },
        },
      },
    },
    operations: [{ kind: 'load', value: {} }],
    exhausted: '/rows/64/x',
    checkpoint: { n: 1, rows: [{}] },
  },
  {
    name: 'self-reading array with a nested array default',
    schema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              sub: { type: 'array', items: { type: 'number' }, default: [1] },
            },
          },
          controls: {
            derived:
              '[...(../rows ?? []).map(r => r ?? {}), ...((../rows ?? []).every(r => (r?.sub ?? []).length > 0) ? [{}] : [])]',
          },
        },
      },
    },
    operations: [{ kind: 'load', value: {} }],
    exhausted: '/rows/64/sub',
    checkpoint: { rows: [{}] },
  },
];

it.each(growth)(
  'charges one default lineage through $name',
  ({ schema, operations, exhausted, checkpoint }) => {
    let result: Result | undefined;
    let defaults = 0;
    for (const operation of operations)
      result = step(schema, result?.state, operation, {}, 0, (event) => {
        if (event.kind === 'default' && ++defaults > 69)
          throw new Error(
            'growth exceeded the test guard without a budget error',
          );
      });
    expect(result?.error?.kind).toBe('default');
    expect(result?.error?.members.map(({ path }) => path)).toEqual([exhausted]);
    expect(result?.readings.get('')?.output).toEqual(checkpoint);
    expect(result?.state.memory.marks.size).toBe(0);
    expect(defaults).toBe(64);
  },
);
