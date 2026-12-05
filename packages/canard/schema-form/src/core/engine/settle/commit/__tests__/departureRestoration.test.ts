import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { createSettlementState, operation as settle } from '../../operation';

it.each([
  {
    title:
      'keeps the extent of a departing list for the item source that the restoration of a transiently live child gave back',
    loaded: ['caller'],
    atOne: { '/phase': 2 },
    atTwo: { '/list': [undefined], '/phase': 3 },
    reopened: [null],
  },
  {
    title:
      'keeps no extent of a departing list for an item that a reaction created and the restoration of a transiently live child removed',
    loaded: [],
    atOne: { '/list': ['made'], '/phase': 2 },
    atTwo: { '/phase': 3 },
    reopened: [],
  },
])('$title, as the reference does', ({ loaded, atOne, atTwo, reopened }) => {
  const schema = {
    type: 'object',
    properties: {
      phase: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            value === 1 ? atOne : value === 2 ? atTwo : {},
        },
      },
      list: {
        type: 'array',
        options: { omitEmpty: false },
        controls: { active: '/phase !== 3', unsetOnInactive: true },
        items: { type: 'string', controls: { active: '/phase === 2' } },
      },
    },
  };
  const operations: Settlement[] = [
    { kind: 'load', value: { phase: 0, list: loaded } },
    { path: '/phase', value: 1 },
    { path: '/phase', value: 0 },
  ];
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let before: State | undefined;
  for (const operation of operations) {
    const reference = step(schema, before, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      reference,
    );
    before = reference.state;
  }
  expect(before?.committed.get('')?.output).toEqual({
    phase: 0,
    list: reopened,
  });
});
