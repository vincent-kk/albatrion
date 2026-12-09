import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement, State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('drops an equal reaction write before it replaces a raw typed source', () => {
  const schema = {
    type: 'object',
    properties: {
      typed: { type: ['number', 'string'] },
      asText: { type: 'boolean' },
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) => (value ? { '/typed': 2 } : undefined),
        },
      },
    },
    allOf: [
      {
        controls: { active: './asText === false' },
        properties: { typed: { type: 'number' } },
      },
      {
        controls: { active: './asText === true' },
        properties: { typed: { type: 'string' } },
      },
    ],
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const operations: Settlement[] = [
    { kind: 'load', value: { typed: '2', asText: false, trigger: false } },
    { path: '/trigger', value: true },
    { path: '/asText', value: true },
  ];
  let reference: State | undefined;
  for (const operation of operations) {
    const expected = step(schema, reference, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      expected,
    );
    expect(
      [...state.sources.values()].find(({ path }) => path[0] === 'typed')
        ?.value,
    ).toBe('2');
    reference = expected.state;
  }
  expect(state.baseline.output).toEqual({
    typed: '2',
    asText: true,
    trigger: true,
  });
});

it('solves after the first default before choosing the next candidate', () => {
  const schema = {
    type: 'object',
    properties: {
      first: { type: 'boolean', default: true },
      second: { type: 'number', default: 7 },
    },
    allOf: [
      {
        controls: { active: './first === true' },
        properties: { second: { default: 6 } },
      },
    ],
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = { kind: 'load' as const, value: {} };
  const expected = step(schema, undefined, load);
  const actual = settle(state, operationInput(load));
  compareSettlementReading(state, actual, expected);
  expect(state.baseline.output).toEqual({ first: true, second: 6 });
  const fields = [...state.baseline.fields.values()];
  const second = fields.find(({ path }) => path[0] === 'second');
  expect(second && state.memory.get(second.instance)?.hasTakenDefault).toBe(
    true,
  );
});

it('marks every default candidate without writing it while automatic writes are off', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'number', default: 1 },
      b: { type: 'string' },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const operations: Settlement[] = [
    { kind: 'load', value: {}, automatic: 'off' },
    { path: '/b', value: 'next', automatic: 'on' },
  ];
  let reference: State | undefined;
  for (const operation of operations) {
    const expected = step(schema, reference, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      expected,
    );
    reference = expected.state;
  }
  expect(state.baseline.output).toEqual({ b: 'next' });
});

it('evaluates every handler in a layer against the same completed solution', () => {
  const schema = {
    type: 'object',
    properties: {
      start: { type: 'boolean' },
      writer: {
        type: 'boolean',
        controls: {
          derived: '../start',
          injectTo: (value: unknown) =>
            value ? { '/cell': 'after' } : undefined,
        },
      },
      reader: {
        type: 'boolean',
        controls: {
          derived: '../start',
          injectTo: (value: unknown, { rootValue }: { rootValue: unknown }) =>
            value && typeof rootValue === 'object' && rootValue !== null
              ? { '/seen': Reflect.get(rootValue, 'cell') }
              : undefined,
        },
      },
      cell: { type: 'string' },
      seen: { type: 'string' },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = {
    kind: 'load' as const,
    value: { start: false, cell: 'before' },
  };
  const initial = step(schema, undefined, load);
  compareSettlementReading(state, settle(state, operationInput(load)), initial);
  const write = { path: '/start', value: true };
  const expected = step(schema, initial.state, write);
  compareSettlementReading(
    state,
    settle(state, operationInput(write)),
    expected,
  );
  expect(state.baseline.output).toMatchObject({
    cell: 'after',
    seen: 'before',
  });
});

it('gives a later handler of a layer the input it had before an earlier handler wrote', () => {
  const schema = {
    type: 'object',
    properties: {
      start: { type: 'boolean' },
      writer: {
        type: 'boolean',
        controls: {
          derived: '../start',
          injectTo: (value: unknown) =>
            value === true ? { '/cell': 'after' } : undefined,
        },
      },
      cell: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) =>
            value === 'caller' ? { '/seen': 'saw-caller' } : undefined,
        },
      },
      seen: { type: 'string' },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const operations: Settlement[] = [
    { kind: 'load', value: {} },
    { path: '', value: { start: true, cell: 'caller' } },
  ];
  let reference: State | undefined;
  for (const operation of operations) {
    const expected = step(schema, reference, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      expected,
    );
    reference = expected.state;
  }
  expect(state.baseline.output).toMatchObject({ seen: 'saw-caller' });
});

it('applies the prior departure setting after a live field returns and leaves again', () => {
  const schema = {
    type: 'object',
    properties: {
      phase: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            value === 1
              ? { '/phase': 2 }
              : value === 2
                ? { '/target': 'middle', '/phase': 3 }
                : undefined,
        },
      },
      target: {
        type: 'string',
        controls: { active: '../phase % 2 === 0', inactiveValue: 'departed' },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = {
    kind: 'load' as const,
    value: { phase: 0, target: 'initial' },
  };
  const initial = step(schema, undefined, load);
  compareSettlementReading(state, settle(state, operationInput(load)), initial);
  const write = { path: '/phase', value: 1 };
  const expected = step(schema, initial.state, write);
  compareSettlementReading(
    state,
    settle(state, operationInput(write)),
    expected,
  );
  expect(expected.readings.get('/target')?.keptSource).toBe('departed');
  const open = { path: '/phase', value: 4 };
  compareSettlementReading(
    state,
    settle(state, operationInput(open)),
    step(schema, expected.state, open),
  );
  expect(state.baseline.output).toEqual({ phase: 4, target: 'departed' });
});
