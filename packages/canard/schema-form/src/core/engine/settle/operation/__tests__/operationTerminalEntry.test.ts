import { expect, it } from 'vitest';

import {
  terminalContainers,
  terminalWriteForm,
} from '../../../__tests__/step-reference/fixtures/terminalContainers';
import { step } from '../../../__tests__/step-reference/step';
import type { Settlement, State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { observeRuleArguments } from './fixtures/observeRuleArguments';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { withoutCallableIdentity } from '../../__tests__/fixtures/withoutCallableIdentity';

it.each(terminalContainers)(
  'keeps the terminal $name source whole through a mounted operation sequence',
  ({ field, child, initial, replacement, supplied }) => {
    const calls: Parameters<typeof observeRuleArguments>[1] = [];
    const definition = terminalWriteForm(
      { ...field, default: replacement },
      child,
    );
    const schema = observeRuleArguments(definition, calls);
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const operations: Settlement[] = [
      { kind: 'load', value: { field: supplied, sibling: 1, trigger: false } },
      { path: '/field/' + child, value: 42 },
      { path: '/field', value: initial },
      { path: '', value: { field: replacement }, merge: true },
      { path: '/trigger', value: true },
      { kind: 'reset', path: '/field' },
    ];
    let reference: State | undefined;
    for (const operation of operations) {
      const expected = step(schema, reference, operation);
      const args = calls.splice(0);
      const actual = settle(state, operationInput(operation));
      compareSettlementReading(state, actual, expected);
      expect(withoutCallableIdentity(calls.splice(0))).toEqual(
        withoutCallableIdentity(args),
      );
      expect(
        [...state.sources.values()].find(
          (slot) => slot.path.length === 1 && slot.path[0] === 'field',
        )?.value,
      ).toEqual(expected.readings.get('/field')?.keptSource);
      reference = expected.state;
    }
  },
);
