import { bench, describe } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type NumberNode, type ObjectNode } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

/**
 * Object value reads around a pending child write — the cost of reading a
 * parent object while its child's batched commit is still queued, against the
 * same writes with no read, the ancestor walk of a same-value write, and form
 * construction.
 */

/** Nests `leaf` under `depth` object levels named `next`. */
function makeDeepSchema(depth: number): JSONSchema {
  let inner: JSONSchema = {
    type: 'object',
    properties: { leaf: { type: 'number', default: 1 } },
  };
  for (let depthIndex = 0; depthIndex < depth; depthIndex++)
    inner = { type: 'object', properties: { next: inner } } as JSONSchema;
  return inner;
}

/** A root holding one object of `fanout` number fields. */
function makeGroupSchema(fanout: number): JSONSchema {
  return {
    type: 'object',
    properties: {
      group: {
        type: 'object',
        properties: Object.fromEntries(
          Array.from({ length: fanout }, (_, index) => [
            `field_${index}`,
            { type: 'number' as const, default: 0 },
          ]),
        ),
      },
    },
  };
}

const noop = () => {};

/**
 * Drains the event cascade once per iteration: the cascade's loop guard resets
 * on a macrotask, so a lane that never yields one fails. The timer floor is a
 * fixed cost, amortised by doing `BATCH` operations before each drain.
 */
const drain = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const BATCH = 1000;

const form = nodeFromJSONSchema({
  jsonSchema: makeGroupSchema(8),
  onChange: noop,
});
const group = form.find('/group') as ObjectNode;
const field = form.find('/group/field_0') as NumberNode;
let counter = 0;

const leafAt = (depth: number) => {
  const node = nodeFromJSONSchema({
    jsonSchema: makeDeepSchema(depth),
    onChange: noop,
  });
  return node.find('/' + 'next/'.repeat(depth) + 'leaf') as NumberNode;
};
const leaf2 = leafAt(2);
const leaf8 = leafAt(8);
const leaf16 = leafAt(16);
const wide50 = makeGroupSchema(50);

/** Repeats the value a leaf already holds `BATCH` times, then drains. */
const repeatSameValue = (leaf: NumberNode) => async () => {
  for (let index = 0; index < BATCH; index++) leaf.setValue(1);
  await drain();
};

// Core writes settle synchronously; retain the legacy batch/drain workload for comparison.
if (!group || !field)
  throw new Error('object-read benchmark requires mounted fields');

describe('settle: object read after child write', () => {
  bench(
    `${BATCH} × (child write + 1 parent value read) + drain`,
    async () => {
      for (let index = 0; index < BATCH; index++) {
        field.setValue(++counter);
        void group.value;
      }
      await drain();
    },
    { time: 1500 },
  );

  bench(
    `${BATCH} × (child write + 3 parent value reads) + drain`,
    async () => {
      for (let index = 0; index < BATCH; index++) {
        field.setValue(++counter);
        void group.value;
        void group.value;
        void group.value;
      }
      await drain();
    },
    { time: 1500 },
  );

  bench(
    `${BATCH} × child write, no read + drain`,
    async () => {
      for (let index = 0; index < BATCH; index++) field.setValue(++counter);
      await drain();
    },
    { time: 1500 },
  );

  bench(
    `${BATCH} × same-value write at depth 2 + drain`,
    repeatSameValue(leaf2),
    {
      time: 1000,
    },
  );

  bench(
    `${BATCH} × same-value write at depth 8 + drain`,
    repeatSameValue(leaf8),
    {
      time: 1000,
    },
  );

  bench(
    `${BATCH} × same-value write at depth 16 + drain`,
    repeatSameValue(leaf16),
    { time: 1000 },
  );

  bench('create a 50-field form', () => {
    nodeFromJSONSchema({ jsonSchema: wide50, onChange: noop });
  });
});
