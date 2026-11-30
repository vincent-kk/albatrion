import { expect, it } from 'vitest';

import { cloneLite } from '@winglet/common-utils/object';

import { step } from '../../__tests__/step-reference/step';
import { blueprint } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { settle } from '../settle';
import { callerWrite } from '../utils/operation/callerWrite';
import { createSettlementState } from '../utils/operation/createSettlementState';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { withoutCallableIdentity } from './fixtures/withoutCallableIdentity';

/** Reference option that retains writes to a slot inactive throughout the operation. */
const kept = { neverLiveReactionWrites: 'kept' } as const;

it('keeps a write to a field inactive throughout and restores a field live only in the middle', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      kick: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value ? { '/open': true, '/hidden': 'retained' } : undefined,
        },
      },
      hidden: { type: 'string', controls: { active: false } },
      temporary: {
        type: 'string',
        controls: {
          active: '../open',
          injectTo: () => ({ '/temporary': 'overwritten', '/open': false }),
        },
      },
    },
  };
  const state = createSettlementState(
    blueprint(schema, { bindUnionChildren: true, deferRecursiveShape: true }),
    { disableAutomaticWrites: false, unsetOnInactive: false },
  );
  const value = {
    open: false,
    kick: false,
    hidden: 'initial',
    temporary: 'caller',
  };
  const loaded = step(schema, undefined, { kind: 'load', value }, kept);
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value,
      option: WriteOption.None,
    }),
    loaded,
  );
  const reference = step(
    schema,
    loaded.state,
    { path: '/kick', value: true },
    kept,
  );
  const outcome = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['kick'] }, true, WriteOption.None),
  });
  compareSettlementReading(state, outcome, reference);
  const sources = new Map(
    [...state.sources.values()].map((source) => [source.path[0], source.value]),
  );
  expect(sources.get('temporary')).toBe(
    reference.readings.get('/temporary')?.keptSource,
  );
  expect(sources.get('temporary')).toBe('caller');
  expect(sources.get('hidden')).toBe(
    reference.readings.get('/hidden')?.keptSource,
  );
  expect(sources.get('hidden')).toBe('retained');
});

it('compares each published reaction, derived key and default across an independent history', () => {
  const observations: unknown[] = [];
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: 'number',
        default: 1,
        controls: {
          injectTo: (value: unknown, context: unknown) => {
            observations.push(cloneLite({ value, context }));
            return value === 2 ? { '../d': 999 } : {};
          },
        },
      },
      d: { type: 'number', controls: { derived: '../x * 10' } },
    },
  };
  const state = createSettlementState(
    blueprint(schema, {
      bindUnionChildren: true,
      deferRecursiveShape: true,
    }),
    { disableAutomaticWrites: false, unsetOnInactive: false },
  );
  const value = {};
  let reference = step(schema, undefined, { kind: 'load', value }, kept);
  const expected = observations.splice(0);
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value,
      option: WriteOption.None,
    }),
    reference,
  );
  expect(withoutCallableIdentity(observations.splice(0))).toEqual(
    withoutCallableIdentity(expected),
  );
  for (const value of [2, 2, 3]) {
    reference = step(schema, reference.state, { path: '/x', value }, kept);
    const expected = observations.splice(0);
    compareSettlementReading(
      state,
      settle(state, {
        kind: 'write',
        write: callerWrite({ path: ['x'] }, value, WriteOption.None),
      }),
      reference,
    );
    expect(withoutCallableIdentity(observations.splice(0))).toEqual(
      withoutCallableIdentity(expected),
    );
  }
});

it('publishes only the first complete checkpoint when the next layer exceeds its allowance', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            typeof value === 'number' && value > 0
              ? { '/x': value + 1 }
              : undefined,
        },
      },
      d: { type: 'number', controls: { derived: '../x * 2' } },
    },
  };
  const state = createSettlementState(
    blueprint(schema, {
      bindUnionChildren: true,
      deferRecursiveShape: true,
    }),
    { disableAutomaticWrites: false, unsetOnInactive: false },
  );
  const value = { x: 0 };
  const loaded = step(schema, undefined, { kind: 'load', value }, kept);
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value,
      option: WriteOption.None,
    }),
    loaded,
  );
  const reference = step(schema, loaded.state, { path: '/x', value: 1 }, kept);
  const result = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['x'] }, 1, WriteOption.None),
  });
  compareSettlementReading(state, result, reference);
  expect(result).toMatchObject({ checkpoint: 'firstSolved' });
  expect(
    [...state.sources.values()].find(({ path }) => path[0] === 'x')?.value,
  ).toBe(1);
});
