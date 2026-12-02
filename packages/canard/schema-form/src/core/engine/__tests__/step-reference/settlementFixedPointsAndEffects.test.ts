import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('two copied values converge to the first read value', () => {
  const a = { type: JSON_VALUE_TYPES, controls: { derived: '../b' } };
  const b = { type: JSON_VALUE_TYPES, controls: { derived: '../a' } };
  const write = { path: '', value: { a: 0, b: 1 } };
  expect(
    play(
      { type: 'object', properties: { a, b } },
      { a: 0, b: 0 },
      write,
    ).readings.get('')?.output,
  ).toEqual({ a: 1, b: 1 });
  expect(
    play(
      { type: 'object', properties: { b, a } },
      { a: 0, b: 0 },
      write,
    ).readings.get('')?.output,
  ).toEqual({ a: 0, b: 0 });
});

it('a unique fixed point does not ensure convergence from held', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../a === 2 ? 2 : ../a === 0 ? 1 : 0' },
      },
    },
  };
  const failed = play(schema, { a: 2 }, { path: '/a', value: 0 });
  expect(failed.error?.members.map(({ path }) => path)).toEqual(['/a']);
  expect(failed.readings.get('/a')).toMatchObject({ output: 0, keptSource: 0 });
  expect(play(schema, { a: 2 }).readings.get('/a')?.output).toBe(2);
});

it('a manual override can be consistent with the last dependency key', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        d: { type: JSON_VALUE_TYPES },
        p: { type: JSON_VALUE_TYPES, controls: { derived: '../d' } },
      },
    },
    { d: 1 },
    { path: '/p', value: 9 },
  );
  expect(result.readings.get('/p')?.output).toBe(9);
  expect(
    [...result.state.memory.keys.values()].map(({ inputs }) => inputs),
  ).toEqual([[1]]);
});

it('load fills an unmarked, already live empty field', () => {
  const schema = {
    type: 'object',
    properties: {
      s: { type: JSON_VALUE_TYPES },
      p: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      { controls: { active: './s == 1' }, properties: { p: { default: 7 } } },
    ],
  };
  const edited = play(schema, { s: 0 }, { path: '/s', value: 1 });
  const reloaded = play(schema, { s: 1 });
  expect(edited.readings.get('/p')?.output).toBeUndefined();
  expect(edited.state.memory.marks.size).toBe(0);
  expect(reloaded.readings.get('/p')?.output).toBe(7);
});

it('an absent formula result keeps an installed live source', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: JSON_VALUE_TYPES, controls: { derived: 'undefined' } },
    },
  };
  expect(
    play(schema, {}, { path: '/p', value: 9 }).readings.get('/p')?.output,
  ).toBe(9);
  expect(play(schema, { p: 9 }).readings.get('/p')?.output).toBe(9);
});

it('an attached handler runs on load and fills only an empty destination', () => {
  const schema = {
    type: 'object',
    properties: {
      n: { type: JSON_VALUE_TYPES },
      t: { type: JSON_VALUE_TYPES },
      lock: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './lock === true' },
        properties: { n: { controls: { injectTo: 'v => ({"../t": 1})' } } },
      },
    ],
  };
  const edited = play(
    schema,
    { n: 5, lock: false },
    { path: '/lock', value: true },
  );
  expect(edited.readings.get('/t')?.output).toBe(1);
  const loaded = play(schema, { n: 5, lock: true });
  expect(loaded.readings.get('/t')?.output).toBe(1);
  expect(loaded.calls.map(({ value }) => value)).toEqual([5]);
  const reloaded = play(schema, { n: 5, lock: true, t: 9 });
  expect(reloaded.readings.get('/t')?.output).toBe(9);
  expect(reloaded.calls.map(({ value }) => value)).toEqual([5]);
});

it('equal output can carry different default marks', () => {
  const schema = {
    type: 'object',
    properties: { p: { type: JSON_VALUE_TYPES, default: 1 } },
  };
  const filled = play(schema, {});
  const reloaded = play(schema, { p: 1 });
  expect(filled.readings.get('')?.output).toEqual(
    reloaded.readings.get('')?.output,
  );
  expect(filled.state.memory.marks.size).toBe(1);
  expect(reloaded.state.memory.marks.size).toBe(0);
});

it('a load recalculates a manually cleared empty derived field', () => {
  const schema = {
    type: 'object',
    properties: {
      d: { type: JSON_VALUE_TYPES },
      p: { type: JSON_VALUE_TYPES, controls: { derived: '1 + 0 * ../d' } },
    },
  };
  const edited = play(schema, { d: 1 }, { path: '/p', value: undefined });
  expect(edited.readings.get('/p')?.output).toBeUndefined();
  const load = step(schema, undefined, { kind: 'load', value: { d: 1 } });
  expect(load.readings.get('/p')?.output).toBe(1);
});

it('a zero-dependency formula recomputes on reappearance', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: JSON_VALUE_TYPES },
      p: {
        type: JSON_VALUE_TYPES,
        controls: { active: '../on === true', derived: '1' },
      },
    },
  };
  const result = play(
    schema,
    { on: true },
    { path: '/p', value: 9 },
    { path: '/on', value: false },
    { path: '/on', value: true },
  );
  expect(result.readings.get('/p')?.output).toBe(1);
});

it('a transient handler call can leave the same final state', () => {
  const schema = {
    type: 'object',
    properties: {
      n: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../t": v})' },
      },
      t: { type: JSON_VALUE_TYPES },
    },
  };
  const value = { n: 0, t: 0 };
  const writes = [
    { path: '/n', value: 1 },
    { path: '/n', value: 2 },
  ];
  const loaded = play(schema, value);
  const first = step(schema, loaded.state, writes[0]);
  const second = step(schema, first.state, writes[1]);
  const batch = step(schema, loaded.state, { kind: 'batch', writes });
  expect([...first.calls, ...second.calls].map(({ value }) => value)).toEqual([
    1, 2,
  ]);
  expect(batch.calls.map(({ value }) => value)).toEqual([1, 2]);
  expect(batch.state).toEqual(second.state);
});

it('a returning batch dependency recomputes a manual override', () => {
  const schema = {
    type: 'object',
    properties: {
      d: { type: JSON_VALUE_TYPES },
      p: { type: JSON_VALUE_TYPES, controls: { derived: '../d' } },
    },
  };
  const value = { d: 0, p: 0 };
  const initial = { path: '/p', value: 9 };
  const writes = [
    { path: '/d', value: 1 },
    { path: '/d', value: 0 },
  ];
  const batch = play(schema, value, initial, { kind: 'batch', writes });
  expect(batch.readings.get('')?.output).toEqual({ d: 0, p: 0 });
  expect(
    play(schema, value, initial, ...writes).readings.get('')?.output,
  ).toEqual({ d: 0, p: 0 });
});

it('a newly selected default can fill later in its appearance operation', () => {
  const schema = {
    type: 'object',
    properties: {
      n: {
        type: JSON_VALUE_TYPES,
        default: true,
        controls: { injectTo: 'v => ({"../gate": true})' },
      },
      gate: { type: JSON_VALUE_TYPES },
      p: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './gate === true' },
        properties: { p: { default: 7 } },
      },
    ],
  };
  expect(play(schema, {}).readings.get('/p')?.output).toBe(7);
});

it('a repeatedly reacting rule cannot retain its temporary writes', () => {
  const schema = {
    type: 'object',
    properties: {
      n: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../n": 1 - v})' },
      },
    },
  };
  const result = play(schema, {}, { path: '/n', value: 0 });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/n']);
  expect(result.calls).toHaveLength(64);
  expect(result.readings.get('/n')).toMatchObject({ keptSource: 0, output: 0 });
});

it('appearance alone can call a handler with absence', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: JSON_VALUE_TYPES },
      p: {
        type: JSON_VALUE_TYPES,
        controls: { active: '../on', injectTo: 'v => ({})' },
      },
    },
  };
  const result = play(schema, { on: false }, { path: '/on', value: true });
  expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/p', undefined],
  ]);
});
