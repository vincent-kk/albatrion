import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };

type List = { insert(at: number, row: unknown): unknown };

/**
 * Open a list in a row, whose first two numbers have a reader each.
 * @param positions - What the readers `a` and `b` read.
 * @returns The form, and the names of the readers that ran since the last question.
 */
const open = (positions: readonly [a: number, b: number]) => {
  const calls: string[] = [];
  const track = (name: string, value: unknown) => {
    calls.push(name);
    return value;
  };
  const read = (name: string, at: number) => ({
    ...number,
    controls: { derived: `@.track('${name}', (/rows/0/p/${at}))` },
  });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: read('a', positions[0]),
        b: read('b', positions[1]),
        // A row that begins with 3 lets this condition turn for ever.
        spin: {
          ...number,
          default: 1,
          controls: { active: '/rows/0/p/0 === 3 && ../spin === undefined' },
        },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { p: { type: 'array', items: number } } },
        },
      },
    } as unknown as AuthoredSchema,
    defaultValue: { rows: [{ p: [1, 2, 5] }] } as never,
    context: { track },
  }) as FieldNode;
  const find = (path: string) => root.find(path) as unknown as List;
  return { root, find, take: () => calls.splice(0) };
};

it.each<[order: string, positions: readonly [number, number], expected: string[]]>([
  ['as they were declared', [0, 1], ['a', 'b']],
  ['against the order they were declared in', [1, 0], ['b', 'a']],
])('calls the readers of a list by position, %s', (_, positions, expected) => {
  const { find, take } = open(positions);
  take();
  // More places change than are read, so the readers are visited and not the places.
  find('/rows/0/p').insert(0, 8);
  expect(take()).toEqual(expected);
});

it.each([[[0, 1]], [[1, 0]]] as const)(
  'calls them in the same order after an input that was undone: %j',
  (positions) => {
    const plain = open(positions);
    const undone = open(positions);
    expect(() => undone.find('/rows').insert(0, { p: [3, 4] })).toThrow('budget');
    for (const { find, take } of [plain, undone]) {
      take();
      find('/rows/0/p').insert(0, 8);
    }
    expect(undone.take()).toEqual(plain.take());
    expect(undone.root.outputValue).toEqual(plain.root.outputValue);
  },
);
