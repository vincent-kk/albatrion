import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement, State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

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

it('does not move an unfilled fixed position into the installed array extent', () => {
  const item = {
    type: 'object',
    controls: { active: '../../show', unsetOnInactive: false },
    properties: { v: { type: 'string', controls: { unsetOnInactive: false } } },
  };
  const schema = {
    type: 'object',
    properties: {
      show: { type: 'boolean' },
      list: { type: 'array', prefixItems: [item, item, item, item] },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = {
    kind: 'load' as const,
    value: {
      show: true,
      list: [{ v: 'first' }, { v: 'second' }, { v: 'third' }],
    },
  };
  const hide = { path: '/show', value: false };
  const remove = { kind: 'remove' as const, path: '/list', index: 0 };
  const reference = step(
    schema,
    step(schema, step(schema, undefined, load).state, hide).state,
    remove,
  );
  settle(state, operationInput(load));
  settle(state, operationInput(hide));
  const actual = settle(state, operationInput(remove));
  expect(reference.readings.get('')?.output).toEqual({
    show: false,
    list: [{}, {}],
  });
  compareSettlementReading(state, actual, reference);
});
