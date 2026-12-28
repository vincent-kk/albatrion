import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { FieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { restateVacantItems } from '../../fixtures/restateVacantItems';
import { step } from '../step';
import type { Result, Write } from '../types';

/**
 * Replay a load and writes on both implementations, comparing values and node lifetimes.
 * @param schema - Form supported by the production blueprint and reference
 * @param source - Raw load data for both forms
 * @param writes - Ordered caller writes to live addresses
 */
function compareReadings(
  schema: AuthoredSchema & Record<string, unknown>,
  source: unknown,
  writes: readonly Write[] = [],
): void {
  const { root, thrownErrors } = startSceneRun({ schema }, source);
  expect(thrownErrors).toEqual([]);
  let reference = step(schema, undefined, { kind: 'load', value: source });
  let previousNodes = new Map<string, { node: FieldNode; instance: number }>();
  const compare = (result: Result) => {
    expect(result.error).toBeUndefined();
    expect(root.outputValue).toEqual(result.readings.get('')?.output);
    const nodes = new Map<string, { node: FieldNode; instance: number }>();
    for (const [path, reading] of restateVacantItems(result.readings)) {
      if (path === '') continue;
      const node = root.find(path);
      if (!reading.isLive) {
        expect(node, path).toBeNull();
        continue;
      }
      if (!node) throw new Error('Missing live node at ' + path);
      expect(node.type, path).toBe(reading.nodeType);
      const selected = node.jsonSchema;
      if (typeof selected === 'object' && selected.type !== undefined) {
        const types = [selected.type].flat();
        if (selected.nullable === true && !types.includes('null'))
          types.push('null');
        expect(types, path).toEqual(reading.types);
      }
      expect(node.value, path).toEqual(reading.value);
      expect(node.source, path).toEqual(reading.keptSource);
      expect
        .soft(node.isMisfit, path + ' misfit')
        .toBe(reading.isMisfit === true);
      const previous = previousNodes.get(path);
      if (previous)
        expect(node === previous.node, path).toBe(
          reading.instance === previous.instance,
        );
      nodes.set(path, { node, instance: reading.instance });
    }
    previousNodes = nodes;
  };
  compare(reference);

  for (const write of writes) {
    const node = write.path === '' ? root : root.find(write.path);
    if (!node) throw new Error('Missing write target ' + write.path);
    node.setValue(write.value);
    reference = step(schema, reference.state, write);
    compare(reference);
  }
}

/**
 * Expect a load that never settles, because the condition on a field's type reads the field, to leave no form.
 * @param schema - Form supported by the production blueprint.
 * @param source - The load data.
 */
function expectDiscardedLoad(schema: AuthoredSchema, source: unknown): void {
  const { thrownErrors, root } = startSceneRun({ schema }, source);
  expect(thrownErrors).toEqual([`load ${FormErrorCode.BudgetExceeded}`]);
  expect(root.find('/p')).toBeNull();
}

it.each([
  ['a rejected number source', { type: 'number' }, 'SAVE10'],
  ['a numeric string', { type: 'number' }, '3'],
  ['a finite fraction', { type: 'integer' }, 1.5],
  ['a fraction represented as text', { type: 'integer' }, '1.5'],
  ['a non-nullable null', { type: 'number' }, null],
  ['a nullable null', { type: 'number', nullable: true }, null],
  ['a non-finite number', { type: 'number' }, NaN],
  ['an object at a string field', { type: 'string' }, { x: 1 }],
  ['a Date at an object field', { type: 'object' }, new Date(0)],
  ['text before boolean conversion', { type: ['string', 'boolean'] }, 1],
] as const)('reads %s from the same stored source', (_title, field, value) => {
  compareReadings({ type: 'object', properties: { v: field } }, { v: value });
});

it('keeps a rejected number source from a caller write', () => {
  compareReadings(
    { type: 'object', properties: { n: { type: 'number' } } },
    { n: 5 },
    [{ path: '/n', value: 'SAVE10' }],
  );
});

it('recovers a stored word when a union widens again', () => {
  compareReadings(
    {
      type: 'object',
      properties: {
        p: { type: ['string', 'number'] },
        narrow: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: { p: { type: 'number' } },
        },
      ],
    },
    { p: 'word', narrow: false },
    [
      { path: '/narrow', value: true },
      { path: '/narrow', value: false },
    ],
  );
});

it('replaces a rejected object source when its admitted child is written', () => {
  compareReadings(
    {
      type: 'object',
      properties: {
        box: { type: 'object', properties: { child: { type: 'number' } } },
      },
    },
    { box: 'wrong shape' },
    [{ path: '/box/child', value: 4 }],
  );
});

it.each([
  [
    'an object narrowed to array',
    ['object', 'array'],
    { type: 'array' },
    { x: '2' },
  ],
  [
    'an array narrowed to object',
    ['object', 'array'],
    { type: 'object' },
    ['2'],
  ],
  [
    'an array still accepted after narrowing',
    ['object', 'array'],
    { type: 'array' },
    ['2'],
  ],
  [
    'an object narrowed to string',
    ['object', 'string'],
    { type: 'string' },
    { x: 1 },
  ],
] as const)(
  'compares the misfit of %s',
  (_name, type, narrowedSchema, source) => {
    compareReadings(
      {
        type: 'object',
        properties: {
          narrow: { type: 'boolean' },
          p: {
            type,
            properties: { x: { type: 'number' } },
            ...(type[1] === 'array' && { items: { type: 'number' } }),
          },
        },
        allOf: [
          {
            controls: { active: './narrow === true' },
            properties: { p: narrowedSchema },
          },
        ],
      },
      { narrow: false, p: source },
      [
        { path: '/narrow', value: true },
        { path: '/narrow', value: false },
      ],
    );
  },
);

it('admits fixed positions without reading a rejected object as an array', () => {
  compareReadings(
    {
      type: 'object',
      properties: {
        pair: {
          type: 'array',
          prefixItems: [{ type: 'number' }],
          options: { omitEmpty: false },
        },
      },
    },
    { pair: { 0: 4 } },
  );
});

it('keeps accepted non-plain objects and null whole at a branch', () => {
  const date = new Date(0);
  const instance = new (class {
    child = 7;
  })();
  const branch = {
    type: ['object', 'null'],
    properties: { child: { type: 'number' } },
  } as const;
  compareReadings(
    {
      type: 'object',
      properties: {
        date: branch,
        instance: branch,
        empty: branch,
        toggle: { type: 'boolean' },
      },
    },
    { date, instance, empty: null, toggle: false },
    [{ path: '/toggle', value: true }],
  );
});

it('discards a load whose type gate makes the word it reads unreadable', () => {
  expectDiscardedLoad(
    {
      type: 'object',
      properties: { p: { type: ['string', 'number'] } },
      allOf: [
        {
          controls: { active: 'typeof ./p === "string"' },
          properties: { p: { type: 'number' } },
        },
      ],
    },
    { p: 'word' },
  );
});

it('types a container from its own source before composing its child', () => {
  compareReadings(
    {
      type: 'object',
      properties: {
        box: {
          type: ['object', 'string'],
          properties: { child: { type: 'number' } },
        },
      },
      allOf: [
        {
          controls: {
            active: './box !== undefined && (./box).child === undefined',
          },
          properties: { box: { type: 'object' } },
        },
      ],
    },
    { box: { child: 3 } },
  );
});

it('reads absence for a type gate while its target is inactive', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      p: {
        type: ['string', 'number'],
        controls: { active: '../open === true' },
      },
    },
    allOf: [
      {
        controls: { active: 'typeof ./p === "string"' },
        properties: { p: { type: 'number' } },
      },
    ],
  } satisfies AuthoredSchema;
  compareReadings(schema, { open: false, p: 'word' });
  expectDiscardedLoad(schema, { open: true, p: 'word' });
});

it('reads the shared gate source only for its exact type target', () => {
  compareReadings(
    {
      type: 'object',
      properties: { p: { type: ['string', 'number'] } },
      allOf: [
        {
          controls: { active: './p === "bad"' },
          properties: { p: { type: 'number' }, flag: { type: 'boolean' } },
        },
      ],
    },
    { p: 'bad', flag: true },
  );
});

it('types a split array from raw extras before assembling its held items', () => {
  const schema: AuthoredSchema = {
    type: 'object',
    properties: {
      p: { type: ['array', 'string'], items: { type: 'number' } },
    },
    allOf: [
      {
        controls: { active: './p !== undefined && (./p).length === 0' },
        properties: { p: { type: 'array' } },
      },
    ],
  };
  const { root, thrownErrors } = startSceneRun({ schema }, { p: [7] });
  expect(thrownErrors).toEqual([]);
  const field = root.find('/p');
  expect(field?.jsonSchema).toMatchObject({ type: ['array'] });
  expect(field?.source).toStrictEqual([7]);
});
