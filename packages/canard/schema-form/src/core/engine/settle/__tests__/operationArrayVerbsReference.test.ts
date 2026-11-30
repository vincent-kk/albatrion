import { expect, it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { Settlement, State } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { settle } from '../settle';
import { createSettlementState } from '../utils/operation/createSettlementState';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { operationInput } from './fixtures/operationInput';

it.each([false, true])(
  'compares every array action at its commit boundary (terminal=%s)',
  (terminal) => {
    const schema = {
      type: 'array',
      options: { terminal },
      items: { type: 'number' },
    };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const operations: Settlement[] = [
      { kind: 'load', value: [1, 2] },
      { kind: 'push', path: '', value: 3 },
      { kind: 'updateItem', path: '', index: 1, value: 7 },
      { kind: 'insert', path: '', index: 1, value: 4 },
      { kind: 'remove', path: '', index: 0 },
      { kind: 'pop', path: '' },
      { kind: 'clear', path: '' },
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
    expect(before?.committed.get('')?.output).toEqual(terminal ? [1, 2] : []);
  },
);
