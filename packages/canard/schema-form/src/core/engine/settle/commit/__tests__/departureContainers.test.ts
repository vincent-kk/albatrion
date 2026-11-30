import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../../operation/operation';
import { createSettlementState } from '../../operation/utils/state/createSettlementState';

it('retains each opted-out item and restores the extent of a clearing array', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '../open', unsetOnInactive: true },
        items: { type: 'string', controls: { unsetOnInactive: false } },
      },
    },
  };
  const operations: Settlement[] = [
    { kind: 'load', value: { open: true, list: ['first', 'mid', 'last'] } },
    { path: '/list/1', value: undefined },
    { path: '/open', value: false },
    { path: '/open', value: true },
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
    open: true,
    list: ['first', null, 'last'],
  });
});
