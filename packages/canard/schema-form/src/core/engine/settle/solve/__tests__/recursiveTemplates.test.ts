import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import type { ModelValue } from '../../types/modelData';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/**
 * Compare a recursive or shared template on an initial source.
 * @param schema - Authored definition graph
 * @param source - Plain input supplying the admitted template depth
 */
const expectReferenceOutput = (schema: Schema, source: ModelValue) => {
  const actual = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
};

it('rebinds a shared template formula at each occurrence', () => {
  expectReferenceOutput(
    {
      $defs: {
        entry: {
          type: 'object',
          properties: {
            value: { type: 'number' },
            read: { type: 'number', controls: { derived: '../value + 1' } },
          },
        },
      },
      type: 'object',
      properties: {
        first: { $ref: '#/$defs/entry' },
        second: { $ref: '#/$defs/entry' },
      },
    },
    { first: { value: 1 }, second: { value: 8 } },
  );
});

it('materializes recursive source depth while rebinding each active condition', () => {
  expectReferenceOutput(
    {
      $defs: {
        link: {
          type: 'object',
          properties: {
            value: { type: 'number' },
            next: {
              $ref: '#/$defs/link',
              controls: { active: '../value > 0' },
            },
          },
        },
      },
      $ref: '#/$defs/link',
    },
    { value: 3, next: { value: 2, next: { value: 0 } } },
  );
});

it('binds an inherited gate at the referring array across recursive item levels', () => {
  expectReferenceOutput(
    {
      type: 'object',
      $defs: {
        list: { type: 'array', items: { $ref: '#/$defs/list' } },
      },
      properties: {
        on: { type: 'boolean' },
        list: {
          $ref: '#/$defs/list',
          controls: { active: '../on === true' },
        },
      },
    },
    { on: true, list: [[[[]]]] },
  );
});

it('charges recursive demand by its authored declaration along the lineage', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: { next: { $ref: '#/$defs/L', controls: { active: true } } },
      },
    },
    $ref: '#/$defs/L',
  };
  const reference = step(schema, undefined, { kind: 'load', value: {} });
  const actual = solve(makeSolveInput(schema, {}));
  expect(reference.error?.kind).toBe('materialize');
  expect(actual.kind).toBe('budget');
  if (actual.kind !== 'budget')
    throw new Error('Expected a lineage budget failure');
  expect(actual.failure).toMatchObject({
    kind: 'lineage',
    members: [{ schemaPath: '#/$defs/L/properties/next/controls/active' }],
  });
});

it('discovers eighty supplied recursive positions without charging them', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: { next: { type: 'array', items: { $ref: '#/$defs/L' } } },
      },
    },
    $ref: '#/$defs/L',
  };
  let source: ModelValue = { value: 0 };
  for (let depth = 0; depth < 80; depth++) source = { next: [source] };
  expectReferenceOutput(schema, source);
});

it('charges a recursive shape supplied only by a derived object proposal', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        controls: { derived: '({ next: {} })' },
        properties: {
          next: { $ref: '#/$defs/L', controls: { active: true } },
        },
      },
    },
    $ref: '#/$defs/L',
  };
  const reference = step(schema, undefined, { kind: 'load', value: {} });
  const input = makeSolveInput(schema, {});
  const actual = solve(input);
  expect(reference.error?.kind).toBe('materialize');
  expect(actual).toMatchObject({
    kind: 'budget',
    failure: {
      kind: 'lineage',
      members: [{ schemaPath: '#/$defs/L/controls/derived' }],
    },
  });
});
