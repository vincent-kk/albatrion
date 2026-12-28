import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const refer = (name: string, active?: string) => ({
  $ref: '#/$defs/' + name,
  ...(active && { controls: { active } }),
});

/** A definition that states every flag of `x` by an expression and recurs through a property or a list. */
const define = (value: number, next: object) => ({
  type: 'object',
  properties: {
    g: number,
    x: {
      ...number,
      controls: {
        visible: `../g !== ${value}`,
        readOnly: `../g === ${value}`,
        disabled: `../g === ${value}`,
      },
    },
    n: next,
  },
});
const open = (properties: object, $defs: object, more: object = {}) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties,
      $defs,
      ...more,
    } as AuthoredSchema,
    defaultValue: {
      a: 1,
      p: { g: 1, n: { g: 2 } },
      l: { g: 1, n: [{ g: 2 }, { g: 1 }] },
    } as never,
  });
/** Read whether the field is hidden, read-only and disabled. */
const readFlags = (root: ReturnType<typeof open>, path: string) => {
  const node = root.find(path)!;
  return [!node.isVisible, node.isReadOnly, node.isDisabled];
};
const ON = [true, true, true];
const OFF = [false, false, false];

it('applies the flags below a recursive property that has a condition of its own', () => {
  const root = open(
    { a: number, p: refer('D') },
    { D: define(2, refer('D', '../g === 1')) },
  );
  expect(readFlags(root, '/p/x')).toEqual(OFF);
  expect(readFlags(root, '/p/n/x')).toEqual(ON);
  root.find('/p/n/g')!.setValue(3 as never);
  expect(readFlags(root, '/p/n/x')).toEqual(OFF);
});

it('joins the flags of every declaration that applies below a recursion', () => {
  const root = open(
    { a: number, p: refer('E') },
    {
      D: define(2, refer('D', '../g === 1')),
      E: define(3, refer('E', '../g === 1')),
    },
    {
      allOf: [
        { properties: { p: refer('D') }, controls: { active: './a === 1' } },
      ],
    },
  );
  expect(readFlags(root, '/p/n/x')).toEqual(ON);
  root.find('/a')!.setValue(0 as never);
  expect(readFlags(root, '/p/n/x')).toEqual(OFF);
  root.find('/p/n/g')!.setValue(3 as never);
  expect(readFlags(root, '/p/n/x')).toEqual(ON);
});

it('applies the flags in the rows below a recursive list', () => {
  const root = open(
    { a: number, l: refer('D', '../a === 1') },
    { D: define(2, { type: 'array', items: refer('D') }) },
  );
  expect(readFlags(root, '/l/n/0/x')).toEqual(ON);
  expect(readFlags(root, '/l/n/1/x')).toEqual(OFF);
});
