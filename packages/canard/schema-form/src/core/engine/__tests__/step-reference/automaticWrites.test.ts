import { expect, it } from 'vitest';

import { compileSchema } from './compileSchema';
import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { listFields } from './listFields';
import { play } from './play';
import { step } from './step';

it('advances automatic rule memory without taking defaults, derived writes, injections, or exits', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: JSON_VALUE_TYPES },
      x: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({ "../target": v * 10 })' },
      },
      d: { type: JSON_VALUE_TYPES, controls: { derived: '../x * 2' } },
      target: { type: JSON_VALUE_TYPES },
      n: { type: ['string', 'number'] },
      born: {
        type: JSON_VALUE_TYPES,
        default: 'default',
        controls: { active: '../on === true' },
      },
      leaving: {
        type: JSON_VALUE_TYPES,
        controls: { active: '../on === false', unsetOnInactive: true },
      },
      unrelated: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './on === true' },
        properties: { n: { type: 'number' } },
      },
    ],
  };
  const before = play(schema, {
    on: false,
    x: 1,
    d: 2,
    target: 10,
    n: '7',
    leaving: 'held',
  });
  const off = step(schema, before.state, {
    path: '',
    value: { on: true, x: 3 },
    merge: true,
    automatic: 'off',
  });
  expect(off.readings.get('/born')).toMatchObject({
    isLive: true,
    output: undefined,
  });
  expect(off.readings.get('/n')).toMatchObject({
    types: ['number'],
    output: 7,
    keptSource: '7',
  });
  expect(off.readings.get('/leaving')).toMatchObject({
    isLive: false,
    keptSource: 'held',
  });
  expect(off.readings.get('/d')?.output).toBe(2);
  expect(off.readings.get('/target')?.output).toBe(10);
  expect(
    [...off.state.memory.keys.values()].map(({ inputs }) => inputs),
  ).toEqual([[3]]);
  const born = listFields(compileSchema(schema), off.state.sources).find(
    ({ path }) => path === '/born',
  );
  if (!born) throw new Error('expected the born slot');
  expect(
    [...off.state.memory.marks].filter(
      (mark) => !before.state.memory.marks.has(mark),
    ),
  ).toEqual([born.slot.id]);
  const enabled = step(schema, off.state, { path: '/unrelated', value: true });
  expect(enabled.calls).toEqual([]);
  expect(enabled.readings.get('/born')?.output).toBeUndefined();
  expect(enabled.readings.get('/leaving')?.keptSource).toBe('held');
  expect(enabled.readings.get('/d')?.output).toBe(2);
  expect(enabled.readings.get('/target')?.output).toBe(10);
});

it('takes the form default for each write unless that write overrides it', () => {
  const schema = {
    type: 'object',
    properties: {
      x: { type: JSON_VALUE_TYPES },
      d: { type: JSON_VALUE_TYPES, controls: { derived: '../x * 2' } },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { x: 1, d: 9 },
    disableAutomaticWrites: true,
  });
  const result = step(schema, loaded.state, {
    kind: 'batch',
    writes: [
      { path: '/x', value: 2 },
      { path: '/x', value: 3, automatic: 'on' },
      { path: '/x', value: 4, automatic: 'off' },
      { path: '/x', value: 5 },
    ],
  });
  expect(result.readings.get('')?.output).toEqual({ x: 5, d: 6 });
});
