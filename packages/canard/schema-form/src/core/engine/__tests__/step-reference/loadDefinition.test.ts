import { expect, it } from 'vitest';

import { step } from './step';

it('keeps the commit baseline empty when a default hides a loaded field', () => {
  const schema = {
    properties: {
      closed: { default: true },
      detail: {
        controls: { active: '../closed !== true', unsetOnInactive: true },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { detail: 'saved' },
  });
  expect(loaded.readings.get('')?.output).toEqual({ closed: true });
  expect(loaded.readings.get('/detail')?.keptSource).toBe('saved');
  const opened = step(schema, loaded.state, { path: '/closed', value: false });
  expect(opened.readings.get('/detail')?.output).toBe('saved');
});

it('keeps a supplied formula value and stores the final dependency key', () => {
  const schema = {
    properties: {
      rate: { default: 3 },
      amount: {
        controls: {
          derived: 'Number(../rate ?? 0) * 2',
          injectTo: 'value => ({ "../audit": value })',
        },
      },
      audit: {},
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { amount: 999 },
  });
  expect(loaded.calls.map(({ value }) => value)).toEqual([999]);
  expect(loaded.readings.get('')?.output).toEqual({
    rate: 3,
    amount: 999,
    audit: 999,
  });
  const overridden = step(schema, loaded.state, { path: '/amount', value: 7 });
  expect(overridden.readings.get('/amount')?.output).toBe(7);
  const edited = step(schema, overridden.state, { path: '/rate', value: 4 });
  expect(edited.readings.get('')?.output).toEqual({
    rate: 4,
    amount: 8,
    audit: 8,
  });
});
