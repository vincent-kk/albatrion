import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement, State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('discards a default mark when its later reaction fails the budget', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      once: {
        type: 'number',
        default: 1,
        controls: {
          active: '../open',
          injectTo: (value: unknown) =>
            typeof value === 'number' ? { '/once': value + 1 } : undefined,
        },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference: State | undefined;
  const operations: Settlement[] = [
    { kind: 'load', value: { open: false } },
    { path: '/open', value: true },
    { path: '/open', value: false },
  ];
  for (const operation of operations) {
    const expected = step(schema, reference, operation);
    const actual = settle(state, operationInput(operation));
    compareSettlementReading(state, actual, expected);
    if (expected.error) {
      expect(actual).toMatchObject({ checkpoint: 'firstSolved' });
      expect(
        [...state.memory.values()].some(
          ({ hasTakenDefault }) => hasTakenDefault === true,
        ),
      ).toBe(false);
      expect(expected.state.memory.marks.size).toBe(0);
    }
    reference = expected.state;
  }
});

it('refuses the sixty-fifth repeated handler before it is called', () => {
  const seen: number[] = [];
  const schema = {
    type: 'object',
    properties: {
      counter: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) => {
            if (typeof value !== 'number' || value < 1 || value >= 74)
              return undefined;
            seen.push(value);
            return { '/counter': value + 1 };
          },
        },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = { kind: 'load' as const, value: { counter: 0 } };
  const initial = step(schema, undefined, load);
  expect(seen.splice(0)).toEqual([]);
  compareSettlementReading(state, settle(state, operationInput(load)), initial);
  const write = { path: '/counter', value: 1 };
  const expected = step(schema, initial.state, write);
  const expectedCalls = seen.splice(0);
  const actual = settle(state, operationInput(write));
  expect(seen).toEqual(expectedCalls);
  expect(seen).toHaveLength(64);
  compareSettlementReading(state, actual, expected);
});

it.each([
  ['no departure setting', {}],
  ['unsetOnInactive', { unsetOnInactive: true }],
  ['an inactiveValue', { inactiveValue: 'resolved' }],
] as const)(
  'commits the first solved state without treating the departure of a field it hides (%s)',
  (_, leafControls) => {
    const schema = {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        src: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) => (value ? { '../o/y': 'new' } : {}),
          },
        },
        o: {
          type: 'object',
          controls: { active: '/on === true' },
          properties: { y: { type: 'string', controls: leafControls } },
        },
        reopen: {
          type: 'string',
          controls: {
            derived: '/on === false ? "r" : ""',
            injectTo: (value: unknown) => (value ? { '../on': true } : {}),
          },
        },
        closeAgain: {
          type: 'string',
          controls: {
            derived: '/o/y === "new" ? "closed" : ""',
            injectTo: (value: unknown) =>
              value === 'closed' ? { '../on': false } : {},
          },
        },
      },
    };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    let reference: State | undefined;
    const operations: Settlement[] = [
      { kind: 'load', value: { on: true, o: { y: 'y0' } } },
      { path: '', value: { on: false, src: 's', reopen: 'r' }, merge: true },
      { path: '/on', value: true },
    ];
    for (const operation of operations) {
      const expected = step(schema, reference, operation);
      compareSettlementReading(
        state,
        settle(state, operationInput(operation)),
        expected,
      );
      reference = expected.state;
    }
  },
);
