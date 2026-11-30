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
 * Wrap a recursive contribution in one authored child-item hop.
 * @param child - Schema contributing to the item at the next level
 * @returns Parent fragment declaring that item
 */
const hop = (child: Schema): Schema => ({
  properties: { children: { items: child } },
});

it('binds the same recursive clause independently at overlapping hosts', () => {
  const schema: Schema = {
    type: 'array',
    items: { $ref: '#/$defs/item' },
    $defs: {
      item: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          value: { type: ['string', 'number'] },
          children: { type: 'array', items: { $ref: '#/$defs/item' } },
        },
        allOf: [
          {
            controls: { active: "./kind === 'strict'" },
            ...hop(hop({ properties: { value: { type: 'number' } } })),
          },
        ],
      },
    },
  };
  const leaf = { kind: 'strict', value: '2' };
  const operations: Settlement[] = [
    {
      kind: 'load',
      value: [
        {
          ...leaf,
          children: [{ kind: 'loose', value: '2', children: [leaf] }],
        },
      ],
    },
    { path: '/0/children/0/kind', value: 'strict' },
    { path: '/0/kind', value: 'loose' },
  ];
  const target = '/0/children/0/children/0/value';
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let before: State | undefined;
  for (const [index, operation] of operations.entries()) {
    const expected = step(schema, before, operation);
    expect(expected.readings.get(target)?.value).toEqual([2, 2, '2'][index]);
    const actual = settle(state, operationInput(operation));
    compareSettlementReading(state, actual, expected);
    before = expected.state;
  }
});
