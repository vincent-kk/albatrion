import { expect, it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { Settlement, State } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { settle } from '../settle';
import { createSettlementState } from '../utils/operation/createSettlementState';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { operationInput } from './fixtures/operationInput';

it('passes the same published arguments to interaction and departure predicates', () => {
  const calls: unknown[][] = [];
  const schema = {
    type: 'object',
    properties: {
      amount: { type: 'number' },
      target: {
        type: 'string',
        controls: {
          active: '@.isOpen',
          resetInteraction: '@.observe((../amount), (../target))',
          unsetOnInactive: '@.unset((../amount), (../target))',
        },
      },
    },
  };
  const context = {
    isOpen: true,
    observe: (...inputs: unknown[]) => {
      calls.push(['interaction', ...inputs]);
      return inputs[0] === 2;
    },
    unset: (...inputs: unknown[]) => {
      calls.push(['departure', ...inputs]);
      return true;
    },
  };
  const state = createSettlementState(
    blueprint(schema, { bindUnionChildren: true, deferRecursiveShape: true }),
    { disableAutomaticWrites: false, unsetOnInactive: false },
  );
  let reference: State | undefined;
  const operations: Settlement[] = [
    { kind: 'load', value: { amount: 1, target: 'held' }, context },
    { path: '/amount', value: 2 },
    {
      kind: 'context',
      value: {
        ...context,
        isOpen: false,
        unset: (...inputs: unknown[]) => {
          calls.push(['new context', ...inputs]);
          return false;
        },
      },
    },
  ];
  const observed: unknown[][] = [];
  for (const operation of operations) {
    const expected = step(schema, reference, operation);
    const inputs = calls.splice(0);
    const actual = settle(state, operationInput(operation));
    compareSettlementReading(state, actual, expected);
    expect(calls.splice(0)).toEqual(inputs);
    observed.push(...inputs);
    reference = expected.state;
  }
  expect(observed).toEqual([
    ['interaction', 1, 'held'],
    ['interaction', 2, 'held'],
    ['departure', 2, 'held'],
  ]);
});
