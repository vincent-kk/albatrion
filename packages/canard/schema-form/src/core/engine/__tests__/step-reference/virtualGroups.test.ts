import { expect, it, vi } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

it('reads a virtual address as absent in conditions, formulas, watches, and its own handler', () => {
  const receive = vi.fn((_value: unknown) => undefined);
  const schema: Schema = {
    type: 'object',
    properties: {
      witness: {
        type: 'boolean',
        controls: { active: '../pair/1 === undefined' },
      },
      formula: {
        type: 'string',
        controls: {
          derived: '../pair === undefined ? "absent" : "present"',
          watch: ['../pair/1'],
        },
      },
      left: { type: 'string' },
      right: { type: 'string', controls: { derived: '../seed' } },
      seed: { type: 'string' },
    },
    options: {
      virtual: {
        pair: { fields: ['left', 'right'], controls: { injectTo: receive } },
      },
    },
  };
  const loaded = play(schema, { witness: true, left: 'left', seed: 'derived' });
  expect(loaded.readings.get('')?.output).toEqual({
    witness: true,
    formula: 'absent',
    left: 'left',
    right: 'derived',
    seed: 'derived',
  });
  expect(loaded.readings.get('/pair')).toMatchObject({
    keptSource: undefined,
    output: undefined,
    value: ['left', 'derived'],
  });
  expect(receive).toHaveBeenCalledExactlyOnceWith(
    undefined,
    expect.objectContaining({
      dataPath: '/pair',
      schemaPath: '#/options/virtual/pair',
      jsonSchema: expect.objectContaining({ type: 'virtual' }),
    }),
  );
  const edited = step(schema, loaded.state, {
    path: '/formula',
    value: 'manual',
  });
  const changed = step(schema, edited.state, { path: '/seed', value: 'next' });
  expect(changed.readings.get('/formula')?.output).toBe('manual');
  expect(changed.readings.get('/witness')?.isLive).toBe(true);
  expect(changed.readings.get('/pair')?.value).toEqual(['left', 'next']);
  expect(changed.calls).toEqual([]);
  const written = step(schema, changed.state, {
    path: '/pair',
    value: ['edited left', 'next'],
  });
  expect(written.readings.get('/pair')?.value).toEqual(['edited left', 'next']);
  expect(written.readings.get('/left')?.output).toBe('edited left');
  expect(written.readings.get('/pair')?.output).toBeUndefined();
  expect(written.calls).toEqual([]);
  expect(receive).toHaveBeenCalledOnce();
});

it('eliminates a whole virtual write when every member equals its working value', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      left: { type: 'string' },
      right: { type: 'string' },
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (active: unknown) =>
            active ? { '/pair': ['left', 'right'] } : undefined,
        },
      },
    },
    options: { virtual: { pair: { fields: ['left', 'right'] } } },
  };
  const loaded = play(schema, { left: 'left', right: 'right', trigger: false });
  const events: string[] = [];
  const result = step(
    schema,
    loaded.state,
    { path: '/trigger', value: true },
    {},
    0,
    (event) => events.push(event.kind),
  );
  expect(events).toEqual(['solve', 'inject']);
  expect(result.readings.get('')?.output).toEqual({
    left: 'left',
    right: 'right',
    trigger: true,
  });
  const written = step(schema, result.state, {
    kind: 'batch',
    writes: [
      { path: '/left', value: 'written first' },
      { path: '/pair', value: ['written first', 'changed'] },
    ],
  });
  expect(written.readings.get('')?.output).toEqual({
    left: 'written first',
    right: 'changed',
    trigger: true,
  });
  expect(written.readings.get('/pair')?.keptSource).toBeUndefined();
});

it('publishes a virtual tuple containing live empty values and absent inactive members', () => {
  const loaded = play(
    {
      type: 'object',
      properties: {
        empty: { type: 'object' },
        dormant: { type: 'string', controls: { active: false } },
      },
      options: { virtual: { pair: { fields: ['empty', 'dormant'] } } },
    },
    {},
  );
  expect(loaded.readings.get('/pair')?.value).toEqual([{}, undefined]);
  expect(loaded.readings.get('/pair')?.output).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({});
});
