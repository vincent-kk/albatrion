import { expect, it } from 'vitest';

import { blueprint } from '../../compile';

const NUMBER = { type: 'number' };

/** Refer to a definition. */
const refer = (name: string) => ({ $ref: '#/$defs/' + name });

/** Declare an object by its fields. */
const declare = (properties: object, others: object = {}) => ({
  type: 'object',
  properties,
  ...others,
});

/** The object `o` from `X` and `Y`: by the order of two fragments, and from a target and its place. */
const BY_FRAGMENTS = {
  type: 'object',
  allOf: [declare({ o: refer('X') }), declare({ o: refer('Y') })],
};
const BY_REFERENCE = { ...refer('T'), ...declare({ o: refer('X') }) };

/**
 * Count the templates of a form after every deferred layout was read.
 * @throws When a definition never meets its own template again.
 */
function countTemplates($defs: object, properties: object): number {
  const { nodes } = blueprint({ type: 'object', $defs, properties });
  for (let index = 0; index < nodes.length; index++) {
    if (index > 200) throw new Error('The templates do not end.');
    nodes[index].materializeChildren?.();
  }
  return nodes.length;
}

/** Two definitions of an object with one common field, and a target that holds the second. */
const defineTwo = (others: (name: string) => object = () => ({})) => ({
  X: declare({ x: NUMBER, s: NUMBER, ...others('X') }),
  Y: declare({ y: NUMBER, s: NUMBER, ...others('Y') }),
  T: declare({ o: refer('Y') }),
});

/** Templates that further fields add to a form with the first one. */
const countAdded = ($defs: object, first: object, ...further: object[]) =>
  countTemplates($defs, { first, ...further }) -
  countTemplates($defs, { first });

it('shares the templates of uses that come out the same, at any place and depth', () => {
  const $defs = defineTwo();
  expect(countAdded($defs, BY_FRAGMENTS, BY_FRAGMENTS)).toBe(1);
  expect(countAdded($defs, BY_REFERENCE, BY_REFERENCE)).toBe(1);
  expect(countAdded($defs, BY_REFERENCE, declare({ deep: BY_REFERENCE }))).toBe(
    2,
  );
});

it('gives a use a template of its own only where the inputs stand differently', () => {
  // The holder of `o`, `o` itself and `s`, the one field both definitions declare; `x` and `y` stay shared.
  expect(countAdded(defineTwo(), BY_FRAGMENTS, BY_REFERENCE)).toBe(3);
});

const NULLABLE = { type: ['object', 'null'] };

it.each([
  [
    'a list',
    (name: string) => ({ k: { type: 'array', items: refer(name) } }),
    {},
  ],
  ['a nullable object', (name: string) => ({ k: refer(name) }), NULLABLE],
  [
    'a ring',
    (name: string) => ({
      k: { type: 'array', items: refer(name === 'X' ? 'Y' : 'X') },
    }),
    {},
  ],
])(
  'ends for definitions that recur through %s at two orders',
  (_, others, type) => {
    const { X, Y, T } = defineTwo(others);
    const $defs = { X: { ...X, ...type }, Y: { ...Y, ...type }, T };
    expect(countAdded($defs, BY_REFERENCE, BY_REFERENCE)).toBe(1);
    expect(
      countTemplates($defs, { one: BY_FRAGMENTS, two: BY_REFERENCE }),
    ).toBeLessThan(40);
  },
);

it('ends for a list of the root itself', () => {
  const { nodes } = blueprint(
    declare({ s: NUMBER, k: { type: 'array', items: { $ref: '#' } } }),
  );
  for (let index = 0; index < nodes.length; index++)
    nodes[index].materializeChildren?.();
  expect(nodes).toHaveLength(3);
});
