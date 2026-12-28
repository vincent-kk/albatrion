import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/**
 * Open a form whose field or list items are declared by a `$ref` and beside it, and record the values its handlers see.
 * @param build - Gets a declaration with a handler that records its value.
 * @param value - The value of `field`.
 * @returns The observed values in the order the handlers were asked.
 */
function listCalls(
  build: (handled: object) => { $defs: object; field: object },
  value: unknown,
): unknown[] {
  const calls: unknown[] = [];
  const inject = (seen: unknown) => {
    calls.push(seen);
    return {};
  };
  const { $defs, field } = build({ type: 'number', controls: { inject } });
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', $defs, properties: { field } } as AuthoredSchema,
    defaultValue: { field: value } as never,
  });
  return calls;
}

it('asks the handlers of one row before those of the next when a target and its place declare them', () => {
  const calls = listCalls(
    (handled) => ({
      $defs: { base: { type: 'object', properties: { e: handled } } },
      field: {
        type: 'array',
        items: { $ref: '#/$defs/base', properties: { f: handled } },
      },
    }),
    [
      { e: 1, f: 2 },
      { e: 11, f: 12 },
    ],
  ) as number[];
  expect(calls.map((seen) => Math.floor(seen / 10))).toEqual([0, 0, 1, 1]);
});
