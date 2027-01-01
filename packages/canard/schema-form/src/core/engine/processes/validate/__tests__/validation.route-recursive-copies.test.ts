import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

const string = { type: 'string' };
const node = { $ref: '#/$defs/node' };
const rows = { type: 'array', items: node };
const active = (field: object) => ({
  ...field,
  controls: { active: "../kind !== 'z'" },
});

/** Every object of the definition picks one of two rules for `value` by its `kind`. */
const createForm = (
  properties: object,
  first: object = {},
  second: object = {},
): AuthoredSchema => {
  const schema: object = {
    type: 'object',
    properties: { u: node },
    $defs: {
      node: {
        type: ['object', 'null'],
        controls: { discriminator: 'kind' },
        properties: { kind: string, value: string, ...properties },
        oneOf: [
          {
            properties: {
              kind: { const: 'x' },
              value: { $ref: '#/$defs/x' },
              ...first,
            },
          },
          {
            properties: {
              kind: { const: 'y' },
              value: { $ref: '#/$defs/y' },
              ...second,
            },
          },
        ],
      },
      x: { type: 'string', minLength: 3 },
      y: { type: 'string', pattern: '^y' },
    },
  };
  return schema as AuthoredSchema;
};

/** Four objects in each other, `x` and `y` by turns, that all break the rule of their kind; the last one ends the chain. */
const nest = (
  names: readonly [ofX: string, ofY: string],
  wrap: (value: object) => unknown,
  end: unknown,
): object =>
  [3, 2, 1, 0].reduce<object | undefined>(
    (inner, level) => ({
      kind: level % 2 ? 'y' : 'x',
      value: 'a',
      [names[level % 2]]: inner ? wrap(inner) : end,
    }),
    undefined,
  )!;

const inside = (child: object) =>
  createForm({}, { next: child }, { other: child });
const below = ['next', 'next'] as const;
const turns = ['next', 'other'] as const;
const itself = (value: object) => value;
const list = (value: object) => [value];

/**
 * A copy of a fragment that is made below a recursion, after the blueprint was published, lies under the same branch as
 * the copy made with it: an error of the rule that a level did not pick is no error of the level.
 */
describe.each(
  routeOracleValidators.filter(
    ({ name }) => name === 'ajv6' || name === 'ajv8',
  ),
)('with $name', (config) => {
  it.each<[string, AuthoredSchema, object]>([
    ['a property', createForm({ next: node }), nest(below, itself, null)],
    [
      'a property with a condition',
      createForm({ next: active(node) }),
      nest(below, itself, null),
    ],
    ['a list', createForm({ next: rows }), nest(below, list, [])],
    [
      'a list with a condition',
      createForm({ next: active(rows) }),
      nest(below, list, []),
    ],
    ['a property of each branch', inside(node), nest(turns, itself, null)],
    ['a list of each branch', inside(rows), nest(turns, list, [])],
  ])(
    'shows the errors of the branch each level picked, with the recursion in %s',
    async (_, schema, u) => {
      const { truth, shown } = await observeRouting(schema, { u }, config);
      expect(truth.length).toBeGreaterThan(4);
      expect(shown).toEqual(truth);
    },
  );
});
