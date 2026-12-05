import { expect, it } from 'vitest';

import { cloneLite } from '@winglet/common-utils/object';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { withoutCallableIdentity } from '../../__tests__/fixtures/withoutCallableIdentity';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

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
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const value = {
    open: false,
    kick: false,
    hidden: 'initial',
    temporary: 'caller',
  };
  const loaded = step(schema, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    }),
    loaded,
  );
  const reference = step(schema, loaded.state, { path: '/kick', value: true });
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
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const value = {};
  let reference = step(schema, undefined, { kind: 'load', value });
  const expected = observations.splice(0);
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    }),
    reference,
  );
  expect(withoutCallableIdentity(observations.splice(0))).toEqual(
    withoutCallableIdentity(expected),
  );
  for (const value of [2, 2, 3]) {
    reference = step(schema, reference.state, { path: '/x', value });
    const expected = observations.splice(0);
    compareSettlementReading(
      state,
      settle(state, {
        kind: 'write',
        write: callerWrite(
          { path: ['x'] },
          copyCallerInput(value),
          WriteOption.None,
        ),
      }),
      reference,
    );
    expect(withoutCallableIdentity(observations.splice(0))).toEqual(
      withoutCallableIdentity(expected),
    );
  }
});

it.each([
  {
    prefixItems: [{ type: 'string' }],
    allOf: [
      {
        controls: { derived: '../seed' },
        items: { type: 'string', minLength: 3 },
      },
    ],
  },
  {
    items: { type: 'string', minLength: 2 },
    allOf: [{ prefixItems: [{ type: 'string' }] }],
  },
  {
    prefixItems: [{ type: 'string' }],
    items: { type: 'string', minLength: 2 },
    allOf: [
      {
        controls: { derived: '../seed' },
        prefixItems: [
          { type: 'string' },
          { type: 'string' },
          { type: 'string' },
        ],
        items: { type: 'string', minLength: 5 },
      },
    ],
  },
])(
  'gives each declaration’s items to every position beyond its own prefix, like the reference (%#)',
  (list) => {
    const schema = {
      type: 'object',
      properties: {
        seed: { type: 'string' },
        list: { type: 'array', ...list },
      },
    };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const value = { seed: 'S', list: ['a', 'b', 'c', 'd'] };
    const loaded = step(schema, undefined, { kind: 'load', value });
    const load = settle(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    });
    compareSettlementReading(state, load, loaded);
    const reference = step(schema, loaded.state, { path: '/seed', value: 'T' });
    const outcome = settle(state, {
      kind: 'write',
      write: callerWrite({ path: ['seed'] }, 'T', WriteOption.None),
    });
    compareSettlementReading(state, outcome, reference);
    if (outcome.kind !== 'settled')
      throw Error('Expected a completed operation');
    for (const { context } of outcome.published.fields.values()) {
      const engine = context.jsonSchema;
      const expected = reference.state.committedCallbacks?.schemas.get(
        context.dataPath,
      )?.jsonSchema;
      expect(
        typeof engine === 'object' ? engine.minLength : undefined,
        context.dataPath,
      ).toBe(typeof expected === 'object' ? expected.minLength : undefined);
    }
  },
);

it('stores a derived child’s own reading after a derived parent overwrites the child', () => {
  const pair = {
    type: 'object',
    properties: { a: { type: 'string' }, b: { type: 'string' } },
  };
  const schema = {
    type: 'object',
    properties: {
      x: { type: 'string' },
      y: { type: 'number' },
      p1: pair,
      p2: pair,
      o: {
        type: 'object',
        controls: { derived: '../y === 1 ? ../p1 : ../p2' },
        properties: {
          a: { type: 'string', controls: { derived: '../../x' } },
          b: { type: 'string' },
        },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const value = {
    x: 'CHILD',
    y: 1,
    p1: { a: 'P1', b: 'B1' },
    p2: { a: 'P2', b: 'B2' },
  };
  const loaded = step(schema, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    }),
    loaded,
  );
  const reference = step(schema, loaded.state, { path: '/y', value: 2 });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'write',
      write: callerWrite({ path: ['y'] }, 2, WriteOption.None),
    }),
    reference,
  );
  expect(reference.readings.get('/o/a')?.keptSource).toBe('CHILD');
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
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const value = { x: 0 };
  const loaded = step(schema, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    }),
    loaded,
  );
  const reference = step(schema, loaded.state, { path: '/x', value: 1 });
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
