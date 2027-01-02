import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** An array whose first position has a default of its own. */
const form = (first: object = { ...number, default: 7 }) =>
  ({
    type: 'object',
    properties: {
      list: { type: 'array', prefixItems: [first], items: number },
    },
  }) as AuthoredSchema;

/** Every result is the answer of the Lean model. */
it.each<[string, unknown, Input[], unknown[]]>([
  [
    'an empty list',
    { list: [] },
    [
      { push: ['/list'] },
      { set: ['/list', [null, 3]] },
      { set: ['/list', []] },
      { insert: ['/list', 0, 1] },
    ],
    [undefined, [7], [7, 3], undefined, [1]],
  ],
  ['a list without a value', {}, [{ push: ['/list'] }], [undefined, [7]]],
  ['a rejected source', { list: 'x' }, [{ push: ['/list'] }], [undefined, [7]]],
  [
    'a list that loses its items',
    { list: [1, 2] },
    [{ remove: ['/list', 0] }, { remove: ['/list', 0] }, { push: ['/list'] }],
    [[1, 2], [2], undefined, [7]],
  ],
])(
  'fills a declared position only while the list has it: %s',
  (_title, initial, inputs, lists) => {
    const { outputs } = replayInputs(form(), initial, inputs);
    expect(outputs).toEqual(lists.map((list) => (list ? { list } : {})));
  },
);

it('has no field and runs no rule at a position the list lacks', () => {
  const calls: unknown[] = [];
  const first = {
    type: 'object',
    properties: {
      a: {
        ...number,
        default: 1,
        controls: { inject: (value: unknown) => void calls.push(value) },
      },
    },
  };
  const { root } = replayInputs(form(first), { list: [] }, []);
  expect(root.find('/list')!.children).toEqual([]);
  expect(root.find('/list/0')).toBeNull();
  expect(calls).toEqual([]);
});
