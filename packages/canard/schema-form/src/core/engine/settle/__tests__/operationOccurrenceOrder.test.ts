import { it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { Settlement, State } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { operation as settle } from '../operation/operation';
import { createSettlementState } from '../operation/utils/state/createSettlementState';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { operationInput } from './fixtures/operationInput';

it('merges the handlers of one declaration in sibling subtrees in authored property order, as the reference does', () => {
  const schema = {
    type: 'object',
    $defs: {
      n: {
        type: 'object',
        properties: {
          v: {
            type: 'string',
            controls: {
              injectTo: (value: unknown) => ({ '/out': value }),
            },
          },
        },
      },
    },
    properties: {
      b: { $ref: '#/$defs/n' },
      a: { $ref: '#/$defs/n' },
      out: { type: 'string' },
    },
  };
  const operations: Settlement[] = [
    { kind: 'load', value: { a: { v: 'A' }, b: { v: 'B' } } },
    { path: '', value: { a: { v: 'A2' }, b: { v: 'B2' } } },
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
