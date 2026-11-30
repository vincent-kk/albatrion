import { it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement, State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it.each([
  {
    title: 'truncates the load snapshot of a list cleared by an ancestor write',
    schema: {
      type: 'object',
      properties: {
        object: {
          type: 'object',
          properties: {
            x: { type: 'string' },
            y: { type: 'string' },
            list: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
    operations: [
      {
        kind: 'load',
        value: { object: { x: 'x0', y: 'y0', list: ['l0'] } },
      },
      { path: '/object', value: { x: 'auto' } },
      { kind: 'reset', path: '/object' },
    ],
  },
  {
    title: 'truncates the load snapshot of a list cleared by its own write',
    schema: {
      type: 'object',
      properties: { list: { type: 'array', items: { type: 'string' } } },
    },
    operations: [
      { kind: 'load', value: { list: ['l0', 'l1'] } },
      { path: '/list', value: undefined },
      { kind: 'reset', path: '/list' },
      { path: '/list', value: ['m0', 'm1', 'm2'] },
      { path: '/list', value: 'wrong' },
      { kind: 'reset', path: '' },
    ],
  },
] satisfies {
  title: string;
  schema: object;
  operations: Settlement[];
}[])('$title', ({ schema, operations }) => {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let before: State | undefined;
  for (const operation of operations) {
    const expected = step(schema, before, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      expected,
    );
    before = expected.state;
  }
});
