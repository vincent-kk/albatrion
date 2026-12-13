import { expect, it } from 'vitest';

import { causalBudgetTree } from '../../../__tests__/step-reference/fixtures/causalBudgetTree';
import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  State,
  Value,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** A self-reference reached through an ordinary object property. */
const recursiveObject: Schema = {
  type: 'object',
  properties: { value: { type: 'string' }, next: { $ref: '#' } },
};

/** A recursive object with a gated overlay spanning its descendants. */
const recursiveOverlay: Schema = {
  $ref: '#/$defs/base',
  allOf: [{ controls: { active: './on' }, $ref: '#/$defs/overlay' }],
  $defs: {
    base: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        value: { type: 'string' },
        next: { $ref: '#/$defs/base' },
      },
    },
    overlay: {
      properties: {
        value: { minLength: 3 },
        next: { $ref: '#/$defs/overlay' },
      },
    },
  },
};

/** An object whose list items refer back to the object template. */
const recursiveArray: Schema = {
  type: 'object',
  properties: {
    value: { type: 'string' },
    children: { type: 'array', items: { $ref: '#' } },
  },
};

/** Load inputs and counts of subsequent writes that leave the shape unchanged. */
const histories: readonly [string, Schema, Value, number][] = [
  ['plain object', recursiveObject, {}, 3],
  [
    'overlay with supplied descendants',
    recursiveOverlay,
    { on: true, next: { on: false, next: { value: 'v' } } },
    16,
  ],
  ['overlay without supplied descendants', recursiveOverlay, {}, 3],
  [
    'array with two supplied levels',
    recursiveArray,
    { children: [{ children: [{ value: 'v' }] }] },
    5,
  ],
];

it.each(histories)(
  'keeps the recursive frontier stable for %s',
  (_name, schema, value, writes) => {
    const analysis = blueprint(schema);
    const state = createSettlementState(analysis, {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const operations = [
      { kind: 'load' as const, value },
      ...Array.from({ length: writes }, (_, index) => ({
        path: '/value',
        value: String(index),
      })),
    ];
    let previous: State | undefined;
    let mountedTemplates = 0;
    for (const [index, input] of operations.entries()) {
      const reference = step(schema, previous, input);
      const actual = settle(state, operationInput(input));
      if (actual.kind !== 'settled')
        throw Error('Expected a completed operation');
      if (index === 0) mountedTemplates = analysis.nodes.length;
      const live = new Set(
        [...actual.published.fields.values()].map(
          ({ context }) => context.dataPath,
        ),
      );
      const expected = new Set(
        [...reference.readings]
          .filter(([, reading]) => reading.isLive)
          .map(([path]) => path),
      );
      expect
        .soft(live, `live paths after operation ${index}`)
        .toEqual(expected);
      expect
        .soft(analysis.nodes.length, `template count after operation ${index}`)
        .toBe(mountedTemplates);
      previous = reference.state;
    }
  },
);

it('discovers nested recursive demands beneath nonrecursive ancestors', () => {
  const { $defs, ...tree } = causalBudgetTree(['left', 'right'], 'own', 5);
  const schema = {
    $defs,
    type: 'object',
    properties: { tree },
  };
  const input = { kind: 'load' as const, value: { tree: {} } };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const reference = step(schema, undefined, input);
  const actual = settle(state, operationInput(input));
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  const hasNestedDemand = '/tree/left/right/left/right/left';
  const live = [...actual.published.fields.values()].map(
    ({ context }) => context.dataPath,
  );
  const expected = [...reference.readings]
    .filter(([, reading]) => reading.isLive)
    .map(([path]) => path);
  expect(expected).toContain(hasNestedDemand);
  expect(new Set(live)).toEqual(new Set(expected));
});
