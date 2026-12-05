import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/**
 * Recursive item whose reference to itself sits inside the fragment its own clause gates.
 * @param holder - Keywords beside the recursive `$ref`; a stated `type` fixes the kind of the
 *   placeholder an inactive position publishes without resolving the reference
 * @returns Array of items that refer back to the item template
 */
const gatedFragmentSchema = (holder: Record<string, unknown>): Schema => ({
  type: 'array',
  items: { $ref: '#/$defs/item' },
  $defs: {
    item: {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        value: { type: 'string' },
        children: { type: 'array' },
      },
      allOf: [
        {
          controls: { active: "./kind === 'strict'" },
          properties: {
            value: { type: 'string', minLength: 3 },
            children: {
              type: 'array',
              items: { $ref: '#/$defs/item', ...holder },
            },
          },
        },
      ],
    },
  },
});

/** The recursive reference alone, as authored in the reported form. */
const schema = gatedFragmentSchema({});

/** The same form whose recursive reference states its object kind. */
const typedSchema = gatedFragmentSchema({ type: 'object' });

/** Recursive item whose referenced definition carries its own `active`, read from its grandparent item. */
const referencedActiveSchema: Schema = {
  type: 'array',
  items: { $ref: '#/$defs/item' },
  $defs: {
    item: {
      type: 'object',
      controls: { active: '../../open !== false' },
      properties: {
        open: { type: 'boolean' },
        value: { type: 'string', minLength: 2 },
        children: {
          type: 'array',
          items: { $ref: '#/$defs/item', type: 'object' },
        },
      },
    },
  },
};

/**
 * Nest items down to the given depth.
 * @param kinds - Kind of each level, outermost first
 * @returns One item whose descendants follow the listed kinds
 */
const nest = (kinds: readonly string[]): Record<string, unknown> => {
  const [kind, ...rest] = kinds;
  return {
    kind,
    value: 'a',
    ...(rest.length ? { children: [nest(rest)] } : {}),
  };
};

/**
 * Replay operations on the engine and the reference and compare them after each one.
 * @param operations - Load followed by writes, applied in order
 * @param form - Schema both sides settle
 */
const compareWithReference = (
  operations: readonly Settlement[],
  form: Schema,
): void => {
  const state = createSettlementState(blueprint(form), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let before: State | undefined;
  for (const operation of operations) {
    const expected = step(form, before, operation);
    const actual = settle(state, operationInput(operation));
    compareSettlementReading(state, actual, expected);
    if (actual.kind !== 'settled') throw Error('Expected a completed operation');
    const facets = [...actual.published.fields.values()].map(({ context }) => {
      const reference =
        expected.state.committedCallbacks?.schemas.get(context.dataPath)
          ?.jsonSchema;
      const engine = context.jsonSchema;
      return [
        context.dataPath,
        typeof engine === 'object' ? engine.minLength : undefined,
        typeof reference === 'object' ? reference.minLength : undefined,
      ];
    });
    expect(facets.map(([path, engine]) => [path, engine])).toEqual(
      facets.map(([path, , reference]) => [path, reference]),
    );
    before = expected.state;
  }
};

it.each([
  ['reference', ['strict', 'strict', 'strict'], schema],
  ['reference', ['strict', 'strict', 'strict', 'strict'], schema],
  ['reference', ['strict', 'loose', 'strict', 'strict'], schema],
  ['typed reference', ['strict', 'strict', 'strict'], typedSchema],
  ['typed reference', ['strict', 'strict', 'strict', 'strict'], typedSchema],
  ['typed reference', ['strict', 'loose', 'strict', 'strict'], typedSchema],
] as const)(
  'binds the clause each level inherits through its own referring edge (%s, %j)',
  (_, kinds, form) =>
    compareWithReference(
      [
        { kind: 'load', value: [nest(kinds), nest([...kinds].reverse())] },
        { path: '/0/children/0/kind', value: 'loose' },
        { path: '/0/children/0/kind', value: 'strict' },
        { path: '/1/kind', value: 'loose' },
      ],
      form,
    ),
);

it('binds the clause a fourth level inherits when the third level turns loose and back', () =>
  compareWithReference(
    [
      { kind: 'load', value: [nest(['strict', 'strict', 'strict', 'strict'])] },
      { path: '/0/children/0/children/0/kind', value: 'loose' },
      { path: '/0/children/0/kind', value: 'loose' },
      { path: '/0/children/0/children/0/kind', value: 'strict' },
      { path: '/0/children/0/kind', value: 'strict' },
    ],
    typedSchema,
  ));

it('binds a referenced definition’s own active at each occurrence beside the one it inherits', () =>
  compareWithReference(
    [
      {
        kind: 'load',
        value: [
          {
            open: true,
            value: 'a',
            children: [
              {
                open: false,
                value: 'b',
                children: [{ open: true, value: 'c', children: [{ value: 'd' }] }],
              },
            ],
          },
        ],
      },
      { path: '/0/children/0/open', value: true },
      { path: '/0/children/0/children/0/open', value: false },
      { path: '/0/open', value: false },
    ],
    referencedActiveSchema,
  ));

it('binds the nearest occurrence when the same clause enters one edge from two ancestors', () =>
  compareWithReference(
    [
      {
        kind: 'load',
        value: [nest(['strict', 'strict', 'loose', 'strict', 'strict'])],
      },
      { path: '/0/children/0/children/0/kind', value: 'strict' },
      { path: '/0/children/0/children/0/children/0/kind', value: 'loose' },
      { path: '/0/kind', value: 'loose' },
      { path: '/0/kind', value: 'strict' },
    ],
    typedSchema,
  ));
