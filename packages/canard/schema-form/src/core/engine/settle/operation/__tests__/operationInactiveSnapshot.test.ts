import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement, State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('keeps the loaded snapshot of an array that a null ancestor makes inactive, as the reference does', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        options: { omitEmpty: false },
        properties: {
          rows: {
            type: 'array',
            options: { omitEmpty: false },
            items: { type: 'number' },
          },
        },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const operations: Settlement[] = [
    { kind: 'load', value: { box: { rows: [1] } } },
    { path: '/box', value: null },
    { kind: 'reset', path: '' },
  ];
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
  expect(before?.committed.get('')?.output).toEqual({ box: { rows: [1] } });
});
