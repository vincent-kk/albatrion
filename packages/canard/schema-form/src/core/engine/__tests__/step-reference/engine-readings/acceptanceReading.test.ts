import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../types/jsonSchema';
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
    for (const [path, reading] of result.readings) {
      if (path === '') continue;
      const node = root.find(path);
      if (!reading.isLive) {
        expect(node, path).toBeNull();
        continue;
      }
      if (!node) throw new Error('Missing live node at ' + path);
      expect(node.value, path).toEqual(reading.value);
      expect(node.source, path).toEqual(reading.keptSource);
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
  ['two distinct conversions', { type: ['string', 'boolean'] }, 1],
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
