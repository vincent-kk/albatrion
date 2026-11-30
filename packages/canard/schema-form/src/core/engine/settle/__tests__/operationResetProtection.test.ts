import { it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { Settlement, State } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { operation as settle } from '../operation/operation';
import { createSettlementState } from '../operation/utils/state/createSettlementState';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { operationInput } from './fixtures/operationInput';

it('protects the initial values of a reset scope from a reaction of the same reset', () => {
  const schema = {
    type: 'object',
    properties: {
      src: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) => ({ '../tgt': `f(${value})` }),
        },
      },
      tgt: { type: 'string' },
    },
  };
  const operations: Settlement[] = [
    { kind: 'load', value: { src: 'x', tgt: 'custom' } },
    { path: '/tgt', value: 'mine' },
    { path: '/src', value: 'z' },
    { kind: 'reset', path: '' },
    { path: '/src', value: 'y' },
    { kind: 'reset', path: '/tgt' },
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
});
