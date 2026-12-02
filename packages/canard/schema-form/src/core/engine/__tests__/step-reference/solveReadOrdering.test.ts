import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

it('an object reader waits for a descendant admission gate', () => {
  for (const hasItemHandler of [true, false]) {
    const schema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        grp: {
          properties: {
            item: {
              type: 'number',
              controls: {
                active: '../../flag === true',
                ...(hasItemHandler
                  ? { injectTo: 'v => ({"../../itemSeen": v})' }
                  : {}),
              },
            },
          },
        },
        summary: {
          type: 'string',
          controls: {
            derived: 'JSON.stringify(../grp)',
            injectTo: 'v => ({"../snapshot": v})',
          },
        },
        itemSeen: { type: 'number' },
        snapshot: { type: 'string' },
      },
    };
    const result = play(
      schema,
      { flag: false, grp: { item: 10 } },
      { path: '/flag', value: true },
    );
    expect(result.readings.get('/grp')?.output).toEqual({ item: 10 });
    expect(result.readings.get('/snapshot')?.output).toBe('{"item":10}');
    expect(result.calls.map(({ path, value }) => [path, value])).toEqual(
      hasItemHandler
        ? [
            ['/grp/item', 10],
            ['/summary', '{"item":10}'],
          ]
        : [['/summary', '{"item":10}']],
    );
  }
});

it('an undefined formula result reads held, not a provisional value', () => {
  const schema = {
    type: 'object',
    properties: {
      trigger: { type: 'number', default: 0 },
      temp: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../trigger > 0 && ../settled !== 1 ? 99 : 0' },
      },
      echo: {
        type: JSON_VALUE_TYPES,
        controls: {
          derived: '../temp > 50 ? ../temp : undefined',
          injectTo: 'v => ({"../observed": v})',
        },
      },
      settled: {
        type: JSON_VALUE_TYPES,
        controls: { derived: '../trigger > 0 || ../echo === 99 ? 1 : 0' },
      },
      observed: { type: JSON_VALUE_TYPES },
    },
  };
  const result = play(schema, {}, { path: '/trigger', value: 1 });
  expect(result.readings.get('')?.output).toEqual({
    trigger: 1,
    temp: 0,
    settled: 1,
  });
  expect(result.calls).toEqual([]);
});

it('an unread source can loop through a derived copy used by its type selector', () => {
  const schema = {
    type: 'object',
    properties: {
      u: { type: ['string', 'number'] },
      echo: {
        type: JSON_VALUE_TYPES,
        controls: {
          derived: '../u !== undefined ? String(../u) : undefined',
          injectTo: 'v => ({"../observed": v})',
        },
      },
      observed: { type: JSON_VALUE_TYPES },
    },
    allOf: [
      {
        controls: { active: './echo === "abc"' },
        properties: { u: { type: 'number' } },
      },
    ],
  };
  const result = play(schema, {}, { path: '/u', value: 'abc' });
  expect(result.error).toMatchObject({
    kind: 'solve',
    members: [{ path: '/echo' }, { path: '' }],
  });
});

it('a provisional admission never clobbers a saved draft', () => {
  const definitions = {
    trigger: { type: JSON_VALUE_TYPES, default: 0 },
    reveal: { type: JSON_VALUE_TYPES, default: false },
    tempGate: {
      type: JSON_VALUE_TYPES,
      controls: { derived: '../trigger > 0 && ../done !== true' },
    },
    draft: {
      type: JSON_VALUE_TYPES,
      controls: {
        active: '../tempGate === true || ../reveal === true',
        derived: '../tempGate === true ? "CLOBBERED" : undefined',
      },
    },
    done: {
      type: JSON_VALUE_TYPES,
      controls: { derived: '../trigger > 0 || ../draft === "NEVER"' },
    },
  };
  for (const properties of [
    definitions,
    {
      done: definitions.done,
      trigger: definitions.trigger,
      reveal: definitions.reveal,
      tempGate: definitions.tempGate,
      draft: definitions.draft,
    },
  ]) {
    const schema = { type: 'object', properties };
    const hidden = play(
      schema,
      { trigger: 0, reveal: true, draft: 'user-saved-note' },
      { path: '/reveal', value: false },
      { path: '/trigger', value: 1 },
    );
    expect(hidden.error).toBeUndefined();
    expect(hidden.readings.get('/draft')).toMatchObject({
      isLive: false,
      keptSource: 'user-saved-note',
    });
    const shown = step(schema, hidden.state, { path: '/reveal', value: true });
    expect(shown.readings.get('/draft')?.output).toBe('user-saved-note');
  }
});

it('keeping the current output preserves a narrowing source', () => {
  const schema = {
    type: 'object',
    properties: {
      mode: { type: JSON_VALUE_TYPES, default: 'str' },
      obj: {
        properties: {
          a: { type: JSON_VALUE_TYPES, default: 1 },
          u: { type: ['string', 'number'] },
        },
        allOf: [
          {
            controls: { active: './a === 1 && ../mode === "num"' },
            properties: { u: { type: 'number' } },
          },
        ],
      },
    },
  };
  const narrowed = play(
    schema,
    { mode: 'str', obj: { a: 1, u: 'draft' } },
    { path: '/mode', value: 'num' },
  );
  expect(narrowed.readings.get('/obj')?.output).toEqual({ a: 1 });
  const sameOutput = step(schema, narrowed.state, {
    path: '/obj',
    value: { a: 1, u: 'draft' },
  });
  expect(sameOutput.readings.get('/obj/u')?.keptSource).toBe('draft');
  const echo = step(schema, narrowed.state, {
    path: '/obj',
    value: { a: 1 },
  });
  const widen = step(schema, echo.state, { path: '/mode', value: 'str' });
  expect(widen.readings.get('/obj/u')?.keptSource).toBe('draft');
});

it('a full Solve restarts a mutually exclusive admission loop', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: JSON_VALUE_TYPES, controls: { active: '../b === undefined' } },
      b: { type: JSON_VALUE_TYPES, controls: { active: '../a === undefined' } },
    },
  };
  const loaded = play(schema, { b: 1 });
  expect(loaded.readings.get('')?.output).toEqual({ b: 1 });
  const result = step(schema, loaded.state, { path: '/a', value: 1 });
  expect(result.readings.get('')?.output).toEqual({ a: 1 });
  expect(result.readings.get('/b')?.keptSource).toBe(1);
});

it('interprets the shared allowed type and keeps the raw input', () => {
  const schema: Schema = {
    type: 'object',
    properties: { p: { type: ['string', 'number'] } },
    allOf: [
      {
        controls: { active: true },
        properties: { p: { type: ['string', 'number'] } },
      },
      {
        controls: { active: true },
        properties: { p: { type: ['number', 'boolean'] } },
      },
    ],
  };
  const result = play(schema, { p: '42' });
  expect(result.readings.get('/p')).toMatchObject({
    types: ['number'],
    keptSource: '42',
    output: 42,
  });
});

it('an indirect self-typing loop reports its last complete sweep', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      copy: { type: JSON_VALUE_TYPES, controls: { derived: '../p' } },
    },
    allOf: [
      {
        controls: { active: './copy === "42"' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const result = play(schema, { p: 'hi' }, { path: '/p', value: '42' });
  expect(result.error?.kind).toBe('solve');
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/copy', '']);
  expect(result.readings.get('/p')).toMatchObject({
    types: ['string', 'number'],
    keptSource: '42',
    output: '42',
  });
  expect(result.readings.get('/copy')?.output).toBe(42);
});

it('tax and total are settled before the audit handler', () => {
  const schema = {
    type: 'object',
    properties: {
      price: { type: JSON_VALUE_TYPES },
      tax: { type: JSON_VALUE_TYPES, controls: { derived: '../price * 0.1' } },
      total: {
        type: JSON_VALUE_TYPES,
        controls: {
          derived: '../price + ../tax',
          injectTo: 'v => ({"../audit": v})',
        },
      },
      audit: { type: JSON_VALUE_TYPES },
    },
  };
  const result = play(schema, { price: 10 }, { path: '/price', value: 100 });
  expect(result.calls.map(({ value }) => value)).toEqual([110]);
  expect(result.readings.get('/audit')?.output).toBe(110);
});
