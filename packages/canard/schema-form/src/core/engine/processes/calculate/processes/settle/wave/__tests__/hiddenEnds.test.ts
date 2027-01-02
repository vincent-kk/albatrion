import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

import { active, list, number, object } from './fixtures/schemaPieces';

/**
 * A handler sees what the output shows at its row, so an empty row behind the end of a list that leaves it out has no value for
 * the handler. The expected calls are those of the Lean model's definition (`Observation.observed` reads what is published).
 * The tables of the model hold values, not calls, so the calls are counted here.
 */

const TYPES = {
  'a null': [{ type: ['number', 'null'] }, 1, null, '/rows/0 === 1'],
  'an empty text': [{ type: 'string' }, 'a', '', "/rows/0 === 'a'"],
  'an empty object': [object({ v: number }), { v: 1 }, {}, '/rows/0/v === 1'],
} as const;
const trimming = {
  rows: { type: 'array', options: { omitTrailingEmpty: true } },
};

it.each(Object.keys(TYPES) as (keyof typeof TYPES)[])(
  'runs the handler of %s that shows once a row before it has gone',
  (type) => {
    const [items, full, empty, isTrimmed] = TYPES[type];
    const inject = vi.fn((_: unknown) => undefined);
    /** Remove the first row, whose value has the list leave its empty end out, and list what the handlers saw. */
    const seeAfterRemoval = (rows: readonly unknown[]) => {
      const root = nodeFromJSONSchema({
        jsonSchema: object(
          { rows: list({ ...items, controls: { inject } }) },
          { allOf: [{ ...active(isTrimmed), properties: trimming }] },
        ) as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
        defaultValue: { rows },
      }) as unknown as FieldNode;
      inject.mockClear();
      (root.find('/rows') as ArrayNode).remove(0);
      return inject.mock.calls.map(([value]) => value);
    };
    expect(seeAfterRemoval([full, empty])).toEqual([empty]);
    expect(seeAfterRemoval([full, empty, empty])).toEqual([empty, empty]);
    // The list goes on leaving its end out, so the empty row stays hidden.
    expect(seeAfterRemoval([full, full, empty])).toEqual([]);
  },
);

it('runs no handler of a row that a row before it moves while its end stays hidden', () => {
  const inject = vi.fn((_: unknown) => undefined);
  const root = nodeFromJSONSchema({
    jsonSchema: object({
      rows: {
        ...list({ type: 'string', controls: { inject } }),
        options: { omitTrailingEmpty: true },
      },
    }) as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
    defaultValue: { rows: ['a', 'b', '', ''] },
  }) as unknown as FieldNode;
  const rows = root.find('/rows') as ArrayNode;
  inject.mockClear();
  rows.insert(0, 'c');
  expect(inject.mock.calls.map(([value]) => value)).toEqual(['c']);
  inject.mockClear();
  rows.remove(0);
  rows.remove(3);
  expect(inject).not.toHaveBeenCalled();
});
