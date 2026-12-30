import { expect, it } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';
import endlessCombinations from './fixtures/endlessCombinations.json';

const number = { type: 'number' };
const countTo = (count: number) => Array.from({ length: count }, (_, at) => at);
const open = (schema: object) => {
  const compiled = compileGraph(
    buildGraphInput(blueprint(schema as AuthoredSchema)),
  );
  if (typeof compiled === 'string') throw new Error(compiled);
  return compiled.facts.size;
};
/** Definitions in a ring, each with the next one and, under a condition, the one after it, under two names. */
const ring = (count: number) => {
  const at = (index: number) => ({ $ref: `#/$defs/D${index % count}` });
  const definitions = countTo(count).map((index) => [
    `D${index}`,
    {
      type: 'object',
      properties: {
        x: number,
        a: {
          ...at(index),
          allOf: [{ controls: { active: './x === 1' }, ...at(index + 1) }],
        },
        b: {
          ...at(index + 1),
          allOf: [{ controls: { active: '../x === 1' }, ...at(index + 2) }],
        },
      },
    },
  ]);
  return {
    type: 'object',
    properties: { r: at(0) },
    $defs: Object.fromEntries(definitions),
  };
};

it('refuses definitions that meet in ever new combinations by name instead of running out of memory', () => {
  expect(() => open(endlessCombinations)).toThrow(
    expect.objectContaining({
      code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
      details: expect.objectContaining({
        phase: 'compile',
        schemaPath: '#/$defs/A',
      }),
    }),
  );
});

it('opens a form just below the limit and refuses the next larger one by the name of a definition', () => {
  // The analysis makes a definition one declaration for all references to it and passes both. The compiler meets the limit: its
  // templates truly differ, and it asks the place of each where the declarations stand.
  expect(open(ring(13))).toBe(235);
  expect(() => open(ring(14))).toThrow(
    expect.objectContaining({
      code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
      details: expect.objectContaining({
        phase: 'compile',
        schemaPath: '#/$defs/D5',
      }),
    }),
  );
});

it.each([
  ['a title', (piece: number) => ({ title: `row ${piece}` })],
  ['a field', (piece: number) => ({ properties: { [`y${piece}`]: number } })],
])(
  'opens 150 kinds of rows that all refer to one definition, each with %s beside it',
  (_, beside) => {
    const kinds = countTo(150);
    const rows = {
      type: 'object',
      properties: { kind: number },
      controls: { discriminator: 'kind' },
      oneOf: kinds.map((kind) => ({
        properties: {
          kind: { ...number, const: kind },
          rows: {
            type: 'array',
            items: { $ref: '#/$defs/row', ...beside(kind) },
          },
        },
      })),
    };
    const row = {
      type: 'object',
      properties: Object.fromEntries(countTo(5).map((at) => [`x${at}`, number])),
    };
    expect(open({ ...rows, $defs: { row } })).toBe(2);
  },
);

it('opens 2,000 lists that are written once each, whatever they refer to', () => {
  const row = { type: 'object', properties: { a: number } };
  const lists = (items: object) => ({
    type: 'object',
    $defs: { row },
    properties: Object.fromEntries(
      countTo(2000).map((at) => [`l${at}`, { type: 'array', items }]),
    ),
  });
  expect(open(lists(row))).toBe(2001);
  expect(open(lists({ $ref: '#/$defs/row' }))).toBeGreaterThan(1);
});

it('stops the analysis of a schema whose combinations double with every definition', () => {
  // Which of the last n steps went by `b` decides which conditions stand open.
  const step = (index: number) =>
    index < 20 ? { $ref: `#/$defs/D${index + 1}` } : number;
  const definitions = countTo(21).map((index) => [
    `D${index}`,
    {
      type: ['object', 'null'],
      properties: index
        ? { a: step(index), b: step(index) }
        : {
            x: number,
            a: { $ref: '#/$defs/D0' },
            b: {
              $ref: '#/$defs/D0',
              allOf: [{ controls: { active: './x === 1' }, ...step(0) }],
            },
          },
    },
  ]);
  expect(() =>
    blueprint({
      type: 'object',
      properties: { r: { $ref: '#/$defs/D0' } },
      $defs: Object.fromEntries(definitions),
    } as AuthoredSchema),
  ).toThrow('Schema budget exceeded at #/$defs/D0');
});
