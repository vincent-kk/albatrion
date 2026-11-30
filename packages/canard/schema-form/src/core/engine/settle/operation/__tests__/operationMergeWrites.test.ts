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
    title: 'replaces an array named by a merge, its items included',
    schema: {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: { a: { type: 'string' }, b: { type: 'string' } },
          },
        },
        other: { type: 'string' },
      },
    },
    operations: [
      { kind: 'load', value: { list: [{ a: '1', b: '2' }, {}], other: 'o' } },
      { path: '', value: { list: [{ a: 'x' }] }, merge: true },
    ],
  },
  {
    title: 'clears an object named by a merge with an undefined value',
    schema: {
      type: 'object',
      properties: {
        o: { type: 'object', properties: { x: { type: 'string' } } },
        on: { type: 'boolean' },
      },
    },
    operations: [
      { kind: 'load', value: { o: { x: 'x0' }, on: true } },
      { path: '', value: { o: undefined, on: false }, merge: true },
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
