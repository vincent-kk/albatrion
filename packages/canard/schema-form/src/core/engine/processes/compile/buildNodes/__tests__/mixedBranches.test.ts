import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { SetValueOption } from '@/schema-form/core/surface';

const number = { type: 'number' };
const object = { type: 'object', properties: { x: number } };
const list = { type: 'array', items: number };

/** Open a form with one field and read its node after each value, the first one loaded. */
const readNodes = (p: object, values: readonly unknown[]) => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { p } } as AuthoredSchema,
    defaultValue: { p: values[0] } as never,
  });
  return values.map((value, index) => {
    if (index > 0) root.setValue({ p: value } as never, SetValueOption.Merge);
    const node = root.find('/p')!;
    return [node.type, node.value, node.children?.map(({ name }) => name) ?? []];
  });
};

it.each([
  ['oneOf', [number, object]],
  ['oneOf', [object, number]],
  ['anyOf', [number, object]],
] as const)('gives a number and an object of %s branches a node each, which the value chooses', (keyword, branches) => {
  expect(readNodes({ [keyword]: branches }, [1, { x: 2 }, 3])).toEqual([
    ['number', 1, []],
    ['object', { x: 2 }, ['x']],
    ['number', 3, []],
  ]);
});

it('gives a number and a list of open branches a node each', () => {
  expect(readNodes({ oneOf: [number, list] }, [[4, 5], 1, [6]])).toEqual([
    ['array', [4, 5], ['0', '1']],
    ['number', 1, []],
    ['array', [6], ['0']],
  ]);
});

it('keeps the names of the object beside a constant, which restricts no value', () => {
  expect(readNodes({ const: 1, oneOf: [number, object] }, [1, { x: 2 }])).toEqual([
    ['number', 1, []],
    ['object', { x: 2 }, ['x']],
  ]);
});
