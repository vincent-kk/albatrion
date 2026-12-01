import { expect, it, vi } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/**
 * Select a terminal contribution when the container's sibling flag is on.
 * @param container - Branch declaration receiving the terminal overlay.
 * @param siblings - Additional root properties used by the history.
 * @returns Form with a container at /p and a selector at /close.
 */
function closeWithFlag(
  container: Schema,
  siblings?: Record<string, Schema>,
): Schema {
  return {
    type: 'object',
    properties: { close: { type: 'boolean' }, p: container, ...siblings },
    allOf: [
      {
        controls: { active: './close' },
        properties: { p: { options: { terminal: true } } },
      },
    ],
  };
}

it('consumes child sources and keeps only accepted readings and opaque extras', () => {
  const depart = vi.fn(() => {
    throw new Error('ordinary departure');
  });
  const schema = closeWithFlag(
    {
      type: 'object',
      properties: {
        converted: { type: 'number' },
        rejected: { type: 'number' },
        hidden: { type: 'number', controls: { active: '/show' } },
        live: { type: 'number' },
        inner: {
          type: 'object',
          options: { terminal: true },
          properties: { raw: { type: 'number' } },
        },
      },
    },
    { show: { type: 'boolean' } },
  );
  const initial = play(schema, {
    close: false,
    show: true,
    p: {
      converted: '2',
      rejected: 'bad',
      hidden: 7,
      live: 8,
      extra: 9,
      inner: { raw: 'z' },
    },
  });
  const hidden = step(
    schema,
    initial.state,
    { path: '/show', value: false },
    {
      inactiveResolvers: new Map([
        [initial.readings.get('/p/hidden')!.instance, [depart]],
      ]),
    },
  );
  expect(depart).toHaveBeenCalledTimes(1);
  expect(hidden.readings.get('/p/hidden')?.keptSource).toBe(7);
  const live = hidden.readings.get('/p/live')!.instance;
  const result = step(
    schema,
    hidden.state,
    { path: '/close', value: true },
    {
      inactiveResolvers: new Map([[live, [depart]]]),
    },
  );
  const payload = { converted: 2, live: 8, extra: 9, inner: { raw: 'z' } };
  expect(result.readings.get('/p')).toMatchObject({
    instance: initial.readings.get('/p')!.instance,
    strategy: 'terminal',
    keptSource: payload,
    value: payload,
    output: payload,
  });
  expect(result.readings.get('/p')?.keptSource).toEqual(payload);
  expect(result.state.sources.children.get('p')?.children.size).toBe(0);
  expect(
    [...result.readings.keys()].filter((path) => path.startsWith('/p/')),
  ).toEqual([]);
  expect(depart).toHaveBeenCalledTimes(1);
  const detached = step(schema, result.state, {
    kind: 'setHeld',
    instance: live,
    value: 10,
  });
  expect(detached.warnings).toEqual(['detached-write']);
  expect(detached.readings.get('/p')?.keptSource).toEqual(payload);
});

it('takes the supplied whole replacement at a closing boundary and on later terminal writes', () => {
  const schema = closeWithFlag({
    type: 'object',
    properties: { x: { type: 'number' }, old: { type: 'number' } },
    options: { virtual: { group: { fields: ['x', 'old'] } } },
  });
  const closed = play(
    schema,
    { close: false, p: { x: 1, old: 9 } },
    {
      path: '',
      value: { close: true, p: { x: '2', group: 'opaque key' } },
    },
  );
  expect(closed.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: { x: '2', group: 'opaque key' },
    output: { x: '2', group: 'opaque key' },
  });
  const replaced = step(schema, closed.state, {
    path: '/p',
    value: { old: 5 },
  });
  expect(replaced.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: { old: 5 },
    output: { old: 5 },
  });
  expect(replaced.readings.get('/p')?.keptSource).toEqual({ old: 5 });
  expect(
    step(schema, replaced.state, { path: '/p/x', value: 4 }).readings,
  ).toEqual(replaced.readings);
  expect(replaced.readings.has('/p/x')).toBe(false);
});

it.each([false, true])(
  'includes a descendant write from the closing handler layer, reverse order %s',
  (reverseOrder) => {
    const schema = closeWithFlag(
      {
        type: 'object',
        properties: {
          x: { type: 'number' },
          doubled: { type: 'number', controls: { derived: '../x * 2' } },
        },
      },
      {
        trigger: {
          type: 'boolean',
          controls: {
            injectTo: (value: unknown) =>
              value === true
                ? reverseOrder
                  ? { '/p/x': 5, '/close': true }
                  : { '/close': true, '/p/x': 5 }
                : undefined,
          },
        },
      },
    );
    const closed = play(
      schema,
      { close: false, p: { x: 2 } },
      {
        path: '/trigger',
        value: true,
      },
    );
    expect(closed.readings.get('/p')?.keptSource).toEqual({
      x: 5,
      doubled: 10,
    });
    expect(closed.readings.get('/p')?.output).toEqual({ x: 5, doubled: 10 });
    expect(closed.readings.has('/p/x')).toBe(false);
  },
);

it('carries the defaults of a previously initialized branch into the payload', () => {
  const schema = closeWithFlag({
    type: 'object',
    properties: { x: { type: 'number', default: 8 } },
  });
  const direct = play(schema, { close: true, p: {} });
  expect(direct.readings.get('/p')?.keptSource).toEqual({});
  const closed = play(
    schema,
    { close: false, p: {} },
    { path: '/close', value: true },
  );
  expect(closed.readings.get('/p')?.keptSource).toEqual({ x: 8 });
  expect(closed.readings.get('/p')?.output).toEqual({ x: 8 });
});

it('closes from local empty object text before omission', () => {
  const schema: Schema = {
    type: 'object',
    properties: { text: { type: 'string' } },
    allOf: [{ controls: { active: '@.close' }, options: { terminal: true } }],
  };
  const open = play(schema, { text: '' });
  expect(open.readings.get('')?.output).toEqual({});
  expect(open.readings.get('/text')?.value).toBe('');
  const closed = step(schema, open.state, {
    kind: 'context',
    value: { close: true },
  });
  expect(closed.readings.get('')).toMatchObject({
    strategy: 'terminal',
    keptSource: { text: '' },
    output: { text: '' },
  });
});

it('uses the retained branch source and a fresh lifetime when reviving as terminal', () => {
  const p = closeWithFlag({
    type: 'object',
    properties: { x: { type: 'number' } },
  });
  const schema: Schema = {
    type: 'object',
    properties: {
      show: { type: 'boolean' },
      q: {
        ...p,
        controls: { active: '../show' },
        allOf: [
          {
            controls: { active: '@.close' },
            properties: { p: { options: { terminal: true } } },
          },
        ],
      },
    },
  };
  const initial = play(schema, { show: true, q: { p: { x: '2' } } });
  const hidden = step(schema, initial.state, { path: '/show', value: false });
  expect(
    hidden.state.sources.children.get('q')?.children.get('p')?.lastStrategy,
  ).toBe('branch');
  const changed = step(schema, hidden.state, {
    kind: 'context',
    value: { close: true },
  });
  const revived = step(schema, changed.state, { path: '/show', value: true });
  expect(revived.readings.get('/q/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: { x: 2 },
    output: { x: 2 },
  });
  expect(revived.readings.get('/q/p')?.instance).not.toBe(
    initial.readings.get('/q/p')?.instance,
  );
  expect(revived.readings.has('/q/p/x')).toBe(false);
  expect(
    step(schema, structuredClone(changed.state), {
      path: '/show',
      value: true,
    }),
  ).toEqual(revived);
});

it('replaces a rejected host with its accepted composition unless the caller supplies the rejected value', () => {
  const schema = closeWithFlag({
    type: 'object',
    properties: { x: { type: 'number' } },
  });
  const open = play(schema, { close: false, p: 9 });
  expect(open.readings.get('/p')).toMatchObject({ keptSource: 9, value: {} });
  const closed = step(schema, open.state, { path: '/close', value: true });
  expect(closed.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: {},
    value: {},
    output: undefined,
  });
  const rejected = play(
    schema,
    { close: false, p: { x: 1 } },
    {
      path: '',
      value: { close: true, p: 9 },
    },
  );
  expect(rejected.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: 9,
    value: undefined,
    output: undefined,
  });
});

it.each([
  { label: 'ambiguous', source: 1, local: {}, payload: {} },
  { label: 'unique', source: 2, local: '2', payload: '2' },
])(
  'applies the $label conversion rule to the host at closure',
  ({ source, local, payload }) => {
    const schema = closeWithFlag({
      type: ['object', 'string', 'boolean'],
      properties: { x: { type: 'number' } },
    });
    const open = play(schema, { close: false, p: source });
    expect(open.readings.get('/p')).toMatchObject({
      keptSource: source,
      value: local,
    });
    const closed = step(schema, open.state, { path: '/close', value: true });
    expect(closed.readings.get('/p')).toMatchObject({
      strategy: 'terminal',
      keptSource: payload,
      value: payload,
    });
  },
);

it.each([
  {
    label: 'empty text',
    items: { type: 'string' },
    input: ['', 'a'],
    payload: ['', 'a'],
  },
  {
    label: 'unread middle',
    items: { type: 'number' },
    input: [1, 'bad', 3],
    payload: [1, null, 3],
  },
  {
    label: 'unread tail',
    items: { type: 'number' },
    input: [1, 'bad'],
    payload: [1, null],
  },
  {
    label: 'inactive scalar',
    items: { type: 'number', controls: { active: '@.show' } },
    input: [1, 3],
    payload: [null, null],
  },
  {
    label: 'inactive nullable scalar',
    items: { type: ['number', 'null'], controls: { active: '@.show' } },
    input: [9],
    payload: [null],
  },
  {
    label: 'inactive object',
    items: { type: 'object', controls: { active: '@.show' } },
    input: [{ x: 1 }],
    payload: [{}],
  },
  {
    label: 'inactive array',
    items: { type: 'array', controls: { active: '@.show' } },
    input: [[1]],
    payload: [[]],
  },
])(
  'closes a dense array and preserves extent for $label',
  ({ items, input, payload }) => {
    const schema = closeWithFlag({
      type: 'array',
      items,
      options: { omitTrailingEmpty: true },
    });
    const open = play(schema, { close: false, p: input });
    const closed = step(schema, open.state, { path: '/close', value: true });
    const reading = closed.readings.get('/p');
    expect(reading).toMatchObject({
      strategy: 'terminal',
      keptSource: payload,
      value: payload,
      output: payload,
    });
    expect(Object.keys(reading?.keptSource ?? {})).toEqual(
      payload.map((_, index) => String(index)),
    );
    expect(
      [...closed.readings.keys()].filter((path) => path.startsWith('/p/')),
    ).toEqual([]);
  },
);

it('fills the unwritten fixed position of a tuple but keeps the later item', () => {
  const schema = closeWithFlag({
    type: 'array',
    prefixItems: [{ type: 'number' }, { type: 'number' }],
  });
  const open = play(
    schema,
    { close: false, p: [] },
    { path: '/p/1', value: 3 },
  );
  expect(open.readings.get('/p/0')?.value).toBeUndefined();
  const closed = step(schema, open.state, { path: '/close', value: true });
  expect(closed.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: [null, 3],
    output: [null, 3],
  });
  expect(Object.keys(closed.readings.get('/p')?.keptSource ?? {})).toEqual([
    '0',
    '1',
  ]);
});
