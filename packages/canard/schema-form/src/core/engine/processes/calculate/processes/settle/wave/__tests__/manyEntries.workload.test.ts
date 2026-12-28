import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

const number = { type: 'number' };
/** More than a call takes as arguments. */
const COUNT = 131_072;
const numbers = Array.from({ length: COUNT }, (_, index) => index);
const keys = Object.fromEntries(numbers.map((index) => ['k' + index, index]));

it.each([
  [
    'writes a key with each entry',
    { type: 'object', properties: {} },
    {},
    () => Object.fromEntries(numbers.map((index) => ['/o/k' + index, index])),
    keys,
  ],
  [
    'ends every row of a list',
    { type: 'array', items: number },
    numbers,
    () => ({ '/o': [] }),
    [],
  ],
])(
  'applies a return that %s',
  (_, field, held, give, value) => {
    const inject = (at: unknown) => (at === 1 ? give() : undefined);
    const root = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: { s: { ...number, controls: { inject } }, o: field },
      } as any,
      defaultValue: { s: 0, o: held },
    }) as unknown as FieldNode;
    mountFieldNode(root);
    root.find('/s')!.setValue(1);
    expect(root.find('/o')!.value).toEqual(value);
  },
  120_000,
);
