import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement, State } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('inserts a positioned source when the array starts with a wrong-kind object value', () => {
  const schema = { type: 'array', items: { type: 'string' } };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const operations: Settlement[] = [
    { kind: 'load', value: { a: 1 } },
    { kind: 'insert', path: '', index: 1, value: 'ignored' },
    { kind: 'insert', path: '', index: 0, value: 'x' },
  ];
  let previous: State | undefined;
  for (const operation of operations) {
    const reference = step(schema, previous, operation);
    compareSettlementReading(state, settle(state, operationInput(operation)), reference);
    previous = reference.state;
  }
  expect(previous?.committed.get('')?.output).toEqual(['x']);
});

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

it.each([null, 17, { 0: 'wrong' }])(
  'leaves the terminal array source %j alone under verbs outside its extent',
  (source) => {
    const schema = { type: 'array', options: { terminal: true } };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const operations: Settlement[] = [
      { kind: 'load', value: [] },
      { path: '', value: source },
      { kind: 'clear', path: '' },
      { kind: 'pop', path: '' },
      { kind: 'remove', path: '', index: 0 },
      { kind: 'push', path: '', value: 'x' },
    ];
    const kept: unknown[] = [];
    let before: State | undefined;
    for (const operation of operations) {
      const expected = step(schema, before, operation);
      compareSettlementReading(
        state,
        settle(state, operationInput(operation)),
        expected,
      );
      kept.push(expected.readings.get('')?.keptSource);
      before = expected.state;
    }
    expect(kept.slice(1)).toEqual([source, source, source, source, ['x']]);
  },
);

it.each([
  { kind: 'remove', path: '/list', index: 0 },
  { kind: 'pop', path: '/list' },
  { kind: 'insert', path: '/list', index: 0, value: 'first' },
] satisfies Settlement[])(
  'moves tuple values across templates under $kind',
  (edit) => {
    const schema = {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          prefixItems: [
            { type: 'number' },
            { type: 'string', default: 'held' },
          ],
        },
      },
    };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const operations: Settlement[] = [
      { kind: 'load', value: { list: [37, 'held'] } },
      edit,
      { kind: 'reset', path: '/list' },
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
  },
);

it('keeps a null entering a non-nullable leaf list without its default', () => {
  const schema = {
    type: 'object',
    properties: {
      list: { type: 'array', items: { type: 'string', default: 'D' } },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const operations: Settlement[] = [
    { kind: 'load', value: { list: ['x', 'y'] } },
    { kind: 'push', path: '/list', value: null },
    { kind: 'insert', path: '/list', index: 0, value: null },
    { kind: 'push', path: '/list', value: undefined },
    { path: '/list', value: ['a', null, undefined, null] },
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
  expect(before?.committed.get('')?.output).toEqual({
    list: ['a', null, null, null],
  });
});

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

it.each(['insert', 'remove'] as const)(
  'moves only the current fold source into a different fixed template on %s',
  (verb) => {
    const text = { type: 'string', default: 'held' };
    const number = { type: 'number' };
    const schema = {
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: [
            {
              controls: { active: '../a' },
              prefixItems: verb === 'insert' ? [text, number] : [number, text],
            },
            {
              controls: { active: '../b' },
              prefixItems: verb === 'insert' ? [number] : [number, number],
            },
          ],
        },
      },
    };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const value = { a: false, b: true, list: verb === 'insert' ? [37] : [37, 37] };
    const commands: Settlement[] = [
      { kind: 'load', value },
      { path: '/b', value: false },
      { path: '/a', value: true },
      verb === 'insert'
        ? { kind: verb, path: '/list', index: 0, value: 'new' }
        : { kind: verb, path: '/list', index: 0 },
      { path: '/a', value: false },
      { path: '/b', value: true },
    ];
    let previous: State | undefined;
    for (const command of commands) {
      const reference = step(schema, previous, command);
      compareSettlementReading(
        state,
        settle(state, operationInput(command)),
        reference,
      );
      previous = reference.state;
    }
  },
);
