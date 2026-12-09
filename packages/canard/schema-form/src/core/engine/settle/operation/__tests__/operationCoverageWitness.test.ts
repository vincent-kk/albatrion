import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { observeOperation } from './fixtures/observeOperation';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('compares an effective null descendant write and a transient field over two firing layers', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      kick: {
        type: 'boolean',
        controls: {
          injectTo: (input: unknown) =>
            input ? { '/open': true, '/box/child': 4 } : undefined,
        },
      },
      box: {
        type: 'object',
        nullable: true,
        properties: { child: { type: 'number' } },
      },
      temporary: {
        type: 'string',
        controls: {
          active: '../open',
          injectTo: () => ({ '/temporary': 'reaction', '/open': false }),
        },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = {
    kind: 'load' as const,
    value: { open: false, kick: false, box: null, temporary: 'caller' },
  };
  const initial = step(schema, undefined, load);
  compareSettlementReading(state, settle(state, operationInput(load)), initial);
  const write = { path: '/kick', value: true };
  const expected = step(schema, initial.state, write);
  const actual = observeOperation(state, operationInput(write));
  compareSettlementReading(state, actual.outcome, expected);
  expect(actual).toMatchObject({
    belowNull: true,
    transient: true,
    invoked: [1, 1],
  });
  expect(expected.readings.get('/box/child')?.output).toBe(4);
  expect(expected.readings.get('/temporary')?.keptSource).toBe('caller');
});
