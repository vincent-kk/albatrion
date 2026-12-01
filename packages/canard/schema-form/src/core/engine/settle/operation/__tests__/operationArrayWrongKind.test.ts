import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('retires the installed extent when an array-only field receives a wrong-kind object', () => {
  const schema = { type: 'array', items: { type: 'string' } };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const commands: Settlement[] = [
    { kind: 'load', value: ['a'] },
    { path: '', value: { 0: 'wrong' } },
    { path: '', value: ['b'] },
  ];
  let referenceState: State | undefined;
  for (const command of commands) {
    const reference = step(schema, referenceState, command);
    compareSettlementReading(
      state,
      operation(state, operationInput(command)),
      reference,
    );
    expect(state.sources.get('')?.array?.length).toBe(
      reference.state.sources.itemCount,
    );
    referenceState = reference.state;
  }
});

it('installs named input alongside the separate positions of a container alternative', () => {
  const schema = {
    type: 'object',
    properties: { numeric: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: '!./numeric' },
        properties: {
          value: { type: 'object', properties: { '0': { type: 'string' } } },
        },
      },
      {
        controls: { active: './numeric' },
        properties: { value: { type: 'array', items: { type: 'number' } } },
      },
    ],
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const commands: Settlement[] = [
    { kind: 'load', value: { numeric: false, value: { 0: 'old' } } },
    { path: '/numeric', value: true },
    { path: '/value', value: [4] },
    { path: '/value', value: { 0: 'new' } },
    { path: '/numeric', value: false },
    { path: '/numeric', value: true },
  ];
  let referenceState: State | undefined;
  for (const command of commands) {
    const reference = step(schema, referenceState, command);
    const actual = operation(state, operationInput(command));
    expect(actual.kind === 'settled' && actual.published.output).toEqual(
      reference.readings.get('')?.output,
    );
    referenceState = reference.state;
  }
  const returned = referenceState?.committed.get('/value');
  expect(returned?.output).toBeUndefined();
  expect(returned?.value).toEqual([]);
});
