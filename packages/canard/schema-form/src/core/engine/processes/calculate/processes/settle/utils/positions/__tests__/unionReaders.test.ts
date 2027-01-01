import { expect, it } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { SetValueOption } from '@/schema-form/core/surface';
import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

const number = { type: 'number' };
/** A field that is an object or a list by its value. The handler beside it only lets such a field open. */
const open = (read: string, wrap: (box: object) => object, value: object) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        go: { ...number, controls: { inject: () => undefined } },
        ...wrap({
          type: ['object', 'array'],
          properties: { a: number },
          items: number,
        }),
        see: { ...number, controls: { derived: `${read} + 1` } },
      },
    } as unknown as AuthoredSchema,
    defaultValue: value as never,
  });

it.each([
  ['a field of the form', '', (box: object) => ({ box }), (box: unknown) => ({ box })],
  [
    'a field of a row',
    '/r/0',
    (box: object) => ({ r: { type: 'array', items: { type: 'object', properties: { box } } } }),
    (box: unknown) => ({ r: [{ box }] }),
  ],
] as const)(
  'lets a formula read a row and a name of %s whose value turns from one into the other',
  (_, at, wrap, hold) => {
    const read = (step: string) => {
      const root = open(`${at}/box/${step}`, wrap, hold([1, 2]));
      return [undefined, [5], { a: 7 }, [3, 4], { a: 8 }].map((box) => {
        if (box) root.setValue(hold(box) as never, SetValueOption.Merge);
        return root.find('/see')!.value;
      });
    };
    // Where the address leads nowhere the formula has no operand, and keeps its last value.
    expect(read('0')).toEqual([2, 6, 6, 4, 4]);
    expect(read('a')).toEqual([undefined, undefined, 8, 8, 9]);
  },
);
