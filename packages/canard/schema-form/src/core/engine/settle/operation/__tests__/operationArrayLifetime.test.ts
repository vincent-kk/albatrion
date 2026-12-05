import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('recreates the source of an array position cut and restored by one operation', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      phase: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            value === 1
              ? { '/items': [], '/phase': 2 }
              : value === 2
                ? { '/items': [{ id: 2 }], '/open': true }
                : undefined,
        },
      },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'number' },
            hidden: { type: 'string', controls: { active: '../../../open' } },
          },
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
    value: { open: false, phase: 0, items: [{ id: 1, hidden: 'old' }] },
  };
  const before = step(schema, undefined, load);
  compareSettlementReading(state, settle(state, operationInput(load)), before);
  const prior = [...state.baseline.fields.values()].find(
    ({ path }) => path.join('/') === 'items/0',
  )?.instance;
  const write = { path: '/phase', value: 1 };
  const expected = step(schema, before.state, write);
  expect(expected.readings.get('/items')?.output).toEqual([{ id: 2 }]);
  const actual = settle(state, operationInput(write));
  compareSettlementReading(state, actual, expected);
  const current = [...state.baseline.fields.values()].find(
    ({ path }) => path.join('/') === 'items/0',
  )?.instance;
  expect(current).toBeDefined();
  expect(current).not.toBe(prior);
});
