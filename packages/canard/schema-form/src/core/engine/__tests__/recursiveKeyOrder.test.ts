import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
/** Two definitions that name the same fields in another order; `level` writes the levels out instead of recurring. */
const define = (names: string[], next: string) => ({
  type: 'object',
  properties: {
    g: number,
    ...Object.fromEntries(names.map((name) => [name, number])),
    ...(next && {
      n: { $ref: '#/$defs/' + next, controls: { active: '../g === 1' } },
    }),
  },
});
const recursive = {
  D: define(['x', 'y'], 'D'),
  E: define(['y', 'x'], 'E'),
};
const writtenOut = {
  D: define(['x', 'y'], 'D1'),
  E: define(['y', 'x'], 'E1'),
  D1: define(['x', 'y'], ''),
  E1: define(['y', 'x'], ''),
};
const LEVEL = { y: 1, x: 2, g: 1, n: { y: 3, x: 4, g: 0 } };

/** Read the order of the keys of both levels at both places while each of the conditions holds or not. */
function readKeyOrders($defs: object): string[] {
  const bring = (properties: object, active?: string) => ({
    properties,
    ...(active && { controls: { active } }),
  });
  const D = { $ref: '#/$defs/D' };
  const E = { $ref: '#/$defs/E' };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, b: number },
      $defs,
      allOf: [
        bring({ p: D, q: E }, './a === 1'),
        bring({ p: E, q: D }),
        bring({ p: D, q: E }, './b === 1'),
      ],
    } as AuthoredSchema,
    defaultValue: { a: 1, b: 0, p: LEVEL, q: LEVEL } as never,
  });
  const read = () => JSON.stringify(root.outputValue);
  const orders = [read()];
  for (const [path, value] of [
    ['/b', 1],
    ['/a', 0],
    ['/b', 0],
  ] as const) {
    root.find(path)!.setValue(value as never);
    orders.push(read());
  }
  return orders;
}

it('gives the keys below a recursion the order they have in the form written out', () => {
  const orders = readKeyOrders(recursive);
  expect(orders).toEqual(readKeyOrders(writtenOut));
  expect(orders[0]).toContain(
    '"p":{"g":1,"x":2,"y":1,"n":{"g":0,"x":4,"y":3}}',
  );
  expect(orders[0]).toContain(
    '"q":{"g":1,"y":1,"x":2,"n":{"g":0,"y":3,"x":4}}',
  );
});
