import { bench, describe } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { JSONSchema } from '@/schema-form/types';

/**
 * findNode hot path — variant-aware traversal cost as path depth and
 * sibling fan-out scale. Driver for `subnodes` linear scan suspicion
 * raised in the design review.
 */

function makeDeepSchema(depth: number): JSONSchema {
  let inner: JSONSchema = {
    type: 'object',
    properties: { leaf: { type: 'string', default: 'leaf' } },
  };
  for (let depthIndex = 0; depthIndex < depth; depthIndex++) {
    inner = {
      type: 'object',
      properties: { next: inner },
    } as JSONSchema;
  }
  return inner;
}

function makeWideSchema(fanout: number): JSONSchema {
  return {
    type: 'object',
    properties: Object.fromEntries(
      Array.from({ length: fanout }, (_, index) => [
        `field_${index}`,
        { type: 'string' as const, default: '' },
      ]),
    ),
  };
}

const noop = () => {};

const depth3 = nodeFromJSONSchema({
  jsonSchema: makeDeepSchema(3),
  onChange: noop,
});
const depth7 = nodeFromJSONSchema({
  jsonSchema: makeDeepSchema(7),
  onChange: noop,
});
const depth12 = nodeFromJSONSchema({
  jsonSchema: makeDeepSchema(12),
  onChange: noop,
});
const wide10 = nodeFromJSONSchema({
  jsonSchema: makeWideSchema(10),
  onChange: noop,
});
const wide50 = nodeFromJSONSchema({
  jsonSchema: makeWideSchema(50),
  onChange: noop,
});

const path3 = '/next/next/next/leaf';
const path7 = '/next/next/next/next/next/next/next/leaf';
const path12 =
  '/next/next/next/next/next/next/next/next/next/next/next/next/leaf';

if (!depth12.find(path12) || !wide50.find('/field_49'))
  throw new Error('find benchmark requires mounted deep and wide leaves');

describe('navigation: find through core', () => {
  bench('depth 3 (4 segments)', () => {
    depth3.find(path3);
  });

  bench('depth 7 (8 segments)', () => {
    depth7.find(path7);
  });

  bench('depth 12 (13 segments)', () => {
    depth12.find(path12);
  });

  bench('wide fanout 10 → last child', () => {
    wide10.find('/field_9');
  });

  bench('wide fanout 50 → last child', () => {
    wide50.find('/field_49');
  });

  bench('wide fanout 50 → first child', () => {
    wide50.find('/field_0');
  });
});
