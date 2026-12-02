import { expect, it, vi } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/**
 * Select a terminal contribution when the container's sibling flag is on.
 * @param container - Branch declaration receiving the terminal overlay.
 * @param siblings - Additional root properties used by the history.
 * @param overlays - Additional selected declarations at the root.
 * @returns Form with a container at /p and a selector at /close.
 */
function closeWithFlag(
  container: Schema,
  siblings?: Record<string, Schema>,
  overlays: readonly Schema[] = [],
): Schema {
  return {
    type: 'object',
    properties: { close: { type: 'boolean' }, p: container, ...siblings },
    allOf: [
      {
        controls: { active: './close' },
        properties: { p: { options: { terminal: true } } },
      },
      ...overlays,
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
  const reopened = step(schema, detached.state, {
    path: '/close',
    value: false,
  });
  expect(reopened.readings.get('/p/converted')?.value).toBe(2);
  expect(reopened.readings.get('/p/live')?.instance).not.toBe(live);
  expect(reopened.readings.get('/p/inner')).toMatchObject({
    strategy: 'terminal',
    value: { raw: 'z' },
  });
  expect(reopened.readings.has('/p/inner/raw')).toBe(false);
  expect(reopened.readings.get('/p')?.output).toEqual(payload);
  const shown = step(schema, reopened.state, { path: '/show', value: true });
  expect(shown.readings.get('/p/hidden')).toMatchObject({
    isLive: true,
    keptSource: undefined,
    value: undefined,
  });
  expect(depart).toHaveBeenCalledTimes(1);
  const newTerminal = step(schema, shown.state, {
    path: '/close',
    value: true,
  });
  const nestedWrite = step(schema, newTerminal.state, {
    path: '/p',
    value: { converted: '2', extra: 9, inner: { raw: 'n' } },
  });
  const newBranch = step(schema, nestedWrite.state, {
    path: '/close',
    value: false,
  });
  expect(newBranch.readings.get('/p')?.output).toEqual({
    converted: 2,
    extra: 9,
    inner: { raw: 'n' },
  });
  expect(newBranch.readings.get('/p/converted')?.keptSource).toBe('2');
  expect(newBranch.readings.has('/p/extra')).toBe(false);
  expect(newBranch.readings.has('/p/inner/raw')).toBe(false);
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
  const opened = step(schema, closed.state, { path: '/close', value: false });
  expect(opened.readings.get('/p/x')).toMatchObject({
    keptSource: '2',
    value: 2,
  });
  expect(opened.readings.get('/p/old')?.value).toBeUndefined();
  const reclosed = step(schema, opened.state, { path: '/close', value: true });
  expect(reclosed.readings.get('/p')?.keptSource).toEqual({ x: 2 });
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
    const reopened = step(schema, closed.state, {
      path: '/close',
      value: false,
    });
    expect(reopened.readings.get('/p/x')?.value).toBe(5);
    expect(reopened.readings.get('/p/doubled')?.value).toBe(10);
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
  const initialized = step(schema, direct.state, {
    path: '/close',
    value: false,
  });
  const restored = step(schema, closed.state, { path: '/close', value: false });
  expect(initialized.readings.get('/p/x')?.value).toBe(8);
  expect(restored.readings.get('/p/x')?.value).toBe(8);
  expect(
    initialized.state.memory.marks.has(
      initialized.readings.get('/p/x')!.instance,
    ),
  ).toBe(true);
  expect(
    restored.state.memory.marks.has(restored.readings.get('/p/x')!.instance),
  ).toBe(false);
});

it('closes from local empty object text before omission', () => {
  const schema: Schema = {
    type: 'object',
    properties: { text: { type: 'string', default: 'fallback' } },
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
  const reopened = step(schema, closed.state, { kind: 'context', value: {} });
  expect(reopened.readings.get('/text')).toMatchObject({
    isLive: true,
    value: '',
    output: undefined,
  });
  expect(reopened.readings.get('')?.output).toEqual({});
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
  { label: 'rejected', source: [], local: {}, payload: {} },
  { label: 'string-first', source: 1, local: '1', payload: '1' },
  { label: 'numeric text', source: 2, local: '2', payload: '2' },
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
    items: { type: 'string', default: 'fallback' },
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
  ({ label, items, input, payload }) => {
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
    const reopened = step(schema, closed.state, {
      path: '/close',
      value: false,
    });
    const shown = step(schema, reopened.state, {
      kind: 'context',
      value: { show: true },
    });
    expect(shown.readings.get('/p')?.keptSource).toEqual(payload);
    expect(shown.readings.get('/p/0')).toMatchObject({ isLive: true });
    if (label === 'empty text') {
      expect(shown.readings.get('/p/0')?.value).toBe('');
      expect(shown.readings.get('/p')?.output).toEqual([null, 'a']);
    }
    if (label === 'unread middle') {
      expect(shown.readings.get('/p/1')?.value).toBeUndefined();
      expect(shown.readings.get('/p')?.output).toEqual([1, null, 3]);
    }
  },
);

it('fills the unwritten fixed position of a tuple but keeps the later item', () => {
  const schema = closeWithFlag({
    type: 'array',
    prefixItems: [
      {
        type: 'number',
        allOf: [{ controls: { active: '@.fill' }, default: 7 }],
      },
      { type: 'number' },
    ],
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
  const reopened = step(schema, closed.state, { path: '/close', value: false });
  expect(reopened.readings.get('/p/0')).toMatchObject({
    isLive: true,
    keptSource: null,
    value: undefined,
  });
  expect(reopened.readings.get('/p/1')?.value).toBe(3);
  expect(reopened.readings.get('/p')?.output).toEqual([null, 3]);
  const enabled = step(schema, closed.state, {
    kind: 'context',
    value: { fill: true },
  });
  const filled = step(schema, enabled.state, { path: '/close', value: false });
  expect(filled.readings.get('/p/0')).toMatchObject({
    keptSource: 7,
    value: 7,
  });
  expect(filled.readings.get('/p')?.output).toEqual([7, 3]);
});

it.each([undefined, 7])(
  'gives only the appearing children a default opportunity at opening (%s)',
  (childDefault) => {
    const handler = vi.fn();
    const schema = closeWithFlag({
      type: 'object',
      default: { x: 1 },
      controls: { injectTo: handler, resetInteraction: 'true' },
      properties: {
        x: {
          type: 'number',
          default: childDefault,
          controls: { resetInteraction: 'true' },
        },
      },
    });
    const initial = play(
      schema,
      { close: true },
      { path: '/p', value: undefined },
    );
    const host = initial.readings.get('/p')!;
    const opened = step(schema, initial.state, {
      path: '/close',
      value: false,
    });
    const child = opened.readings.get('/p/x')!;
    expect(opened.readings.get('/p')).toMatchObject({
      instance: host.instance,
      strategy: 'branch',
      handlers: host.handlers,
      value: childDefault === undefined ? {} : { x: childDefault },
    });
    expect(child).toMatchObject({ isLive: true, value: childDefault });
    expect(opened.interactionResets ?? []).not.toContain(host.instance);
    expect(opened.interactionResets).toEqual([child.instance]);
    expect(
      opened.calls
        .filter(({ path }) => path === '/p')
        .map(({ value }) => value),
    ).toEqual(childDefault === undefined ? [] : [{ x: childDefault }]);
    expect(
      opened.state.memory.marks.has(
        initial.state.sources.children.get('p')!.id,
      ),
    ).toBe(
      initial.state.memory.marks.has(
        initial.state.sources.children.get('p')!.id,
      ),
    );
    expect(opened.state.memory.marks.has(child.instance)).toBe(
      childDefault !== undefined,
    );
  },
);

it('opens a mixed union over its accepted scalar without rewriting its source', () => {
  const schema = closeWithFlag(
    {
      type: ['object', 'string', 'number'],
      properties: { x: { type: 'number', default: 7 } },
    },
    { narrow: { type: 'boolean' } },
    [
      {
        controls: { active: './narrow' },
        properties: { p: { type: 'number' } },
      },
    ],
  );
  const initial = play(schema, { close: true, narrow: true, p: '1.0' });
  const echoed = step(schema, initial.state, { path: '/p', value: 1 });
  const opened = step(schema, echoed.state, { path: '/close', value: false });
  expect(opened.readings.get('/p')).toMatchObject({
    instance: initial.readings.get('/p')?.instance,
    strategy: 'branch',
    value: 1,
    keptSource: '1.0',
  });
  expect(opened.readings.get('/p/x')?.isLive ?? false).toBe(false);
  expect(
    step(schema, opened.state, { path: '/narrow', value: false }).readings.get(
      '/p',
    )?.value,
  ).toBe('1.0');
});

it('keeps a union host source when opening also narrows it to the other container kind', () => {
  for (const { source, narrow, empty, child } of [
    { source: { x: '2' }, narrow: 'array', empty: [], child: 'x' },
    { source: ['2'], narrow: 'object', empty: {}, child: '0' },
  ] as const) {
    const schema = closeWithFlag(
      {
        type: ['object', 'array'],
        properties: { x: { type: 'number' } },
        items: { type: 'number' },
      },
      { narrow: { type: 'boolean' } },
      [
        {
          controls: { active: './narrow' },
          properties: { p: { type: narrow } },
        },
      ],
    );
    const terminal = play(schema, { close: true, narrow: false, p: source });
    const opened = step(schema, terminal.state, {
      path: '',
      merge: true,
      value: { close: false, narrow: true },
    });
    expect(opened.readings.get('/p')).toMatchObject({
      instance: terminal.readings.get('/p')?.instance,
      strategy: 'branch',
      types: [narrow],
      value: empty,
      isMisfit: true,
    });
    expect(opened.readings.get('/p/' + child)?.isLive ?? false).toBe(false);
    const widened = step(schema, opened.state, {
      path: '/narrow',
      value: false,
    });
    expect(widened.readings.get('/p/' + child)).toMatchObject({
      value: 2,
      keptSource: '2',
    });
    expect(widened.readings.get('/p')?.isMisfit ?? false).toBe(false);
  }
});

it.each([null, new Date('2020-01-01T00:00:00Z')])(
  'keeps an accepted atomic object value whole when switching strategy (%s)',
  (value) => {
    const handler = vi.fn();
    const schema = closeWithFlag({
      type: 'object',
      nullable: true,
      properties: {
        x: {
          type: 'number',
          default: 7,
          controls: { derived: '99', injectTo: handler },
        },
      },
    });
    const closed = play(schema, { close: true, p: value });
    const opened = step(schema, closed.state, { path: '/close', value: false });
    const reclosed = step(schema, opened.state, {
      path: '/close',
      value: true,
    });
    for (const [result, strategy] of [
      [closed, 'terminal'],
      [opened, 'branch'],
      [reclosed, 'terminal'],
    ] as const) {
      const p = result.readings.get('/p');
      expect(p?.strategy).toBe(strategy);
      expect(
        p?.value instanceof Date ? p.value.toISOString() : p?.value,
      ).toEqual(value instanceof Date ? value.toISOString() : value);
      expect(p?.isMisfit ?? false).toBe(false);
      expect(result.readings.get('/p/x')?.isLive ?? false).toBe(false);
    }
    expect(handler).not.toHaveBeenCalled();
  },
);

it.each([undefined, 3])(
  'admits the children of a rejected terminal without rewriting the host until a fill (%s)',
  (childDefault) => {
    const schema = closeWithFlag({
      type: 'object',
      properties: { x: { type: 'number', default: childDefault } },
    });
    const closed = play(
      schema,
      { close: true, p: { x: 2 } },
      { path: '/p', value: 9 },
    );
    expect(closed.readings.get('/p')).toMatchObject({
      keptSource: 9,
      value: undefined,
      isMisfit: true,
    });
    const opened = step(schema, closed.state, { path: '/close', value: false });
    expect(opened.readings.get('/p/x')).toMatchObject({
      isLive: true,
      value: childDefault,
    });
    expect(opened.readings.get('/p')?.keptSource).toEqual(
      childDefault === undefined ? 9 : {},
    );
    expect(opened.readings.get('/p')?.value).toEqual(
      childDefault === undefined ? {} : { x: childDefault },
    );
    expect(opened.readings.get('/p')?.isMisfit ?? false).toBe(
      childDefault === undefined,
    );
  },
);

it.each([undefined, 7])(
  'reads a directly written null and a closing placeholder the same way (%s)',
  (defaultValue) => {
    const schema = closeWithFlag({
      type: 'array',
      items: { type: 'number', default: defaultValue },
    });
    const bad = play(
      schema,
      { close: false, p: [1, 2, 3] },
      { path: '/p', value: [1, 'bad', 3] },
    );
    expect(bad.readings.get('/p/1')?.isMisfit).toBe(true);
    const closed = step(schema, bad.state, { path: '/close', value: true });
    const written = play(
      schema,
      { close: true, p: [1, 2, 3] },
      { path: '/p', value: [1, null, 3] },
    );
    for (const terminal of [closed, written]) {
      expect(terminal.readings.get('/p')?.keptSource).toEqual([1, null, 3]);
      const opened = step(schema, terminal.state, {
        path: '/close',
        value: false,
      });
      const item = opened.readings.get('/p/1')!;
      expect(item).toMatchObject({
        isLive: true,
        keptSource: defaultValue ?? null,
        value: defaultValue,
      });
      expect(item.isMisfit ?? false).toBe(false);
      expect(opened.readings.get('/p')?.output).toEqual([
        1,
        defaultValue ?? null,
        3,
      ]);
      expect(opened.state.memory.marks.has(item.instance)).toBe(
        defaultValue !== undefined,
      );
    }
  },
);

it('protects the null placeholder at a nullable item admitted by reopening', () => {
  const schema = closeWithFlag(
    {
      type: 'array',
      items: {
        type: ['number', 'null'],
        default: 7,
        controls: { active: '/show' },
      },
    },
    { show: { type: 'boolean' } },
  );
  const closed = play(
    schema,
    { close: false, show: false, p: [4] },
    { path: '/close', value: true },
  );
  expect(closed.readings.get('/p')?.keptSource).toEqual([null]);
  const opened = step(schema, closed.state, {
    path: '',
    value: { close: false, show: true },
    merge: true,
  });
  const item = opened.readings.get('/p/0')!;
  expect(item).toMatchObject({ isLive: true, keptSource: null, value: null });
  expect(item.isMisfit ?? false).toBe(false);
  expect(opened.state.memory.marks.has(item.instance)).toBe(false);
  expect(opened.readings.get('/p')?.output).toEqual([null]);
});

it.each([9, { x: 2 }])(
  'gives a readmitted host an ordinary default opportunity for its retained source (%s)',
  (source) => {
    const q = closeWithFlag({
      type: 'object',
      default: { x: 1 },
      properties: { x: { type: 'number' } },
    });
    const schema: Schema = {
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        q: { ...q, controls: { active: '../show' } },
      },
    };
    const initial = play(
      schema,
      { show: true, q: { close: true, p: { x: 3 } } },
      { path: '/q/p', value: source },
    );
    const hidden = step(schema, initial.state, { path: '/show', value: false });
    expect(
      hidden.state.sources.children.get('q')?.children.get('p')?.lastStrategy,
    ).toBe('terminal');
    const gate = step(schema, hidden.state, { path: '/q/close', value: false });
    const revived = step(schema, structuredClone(gate.state), {
      path: '/show',
      value: true,
    });
    const value = typeof source === 'number' ? { x: 1 } : source;
    expect(revived.readings.get('/q/p')).toMatchObject({
      strategy: 'branch',
      keptSource: {},
      output: value,
    });
    expect(revived.readings.get('/q/p')?.instance).not.toBe(
      initial.readings.get('/q/p')?.instance,
    );
    expect(revived.readings.get('/q/p/x')?.value).toBe(value.x);
    expect(revived.readings.get('/q/p')?.isMisfit ?? false).toBe(false);
  },
);
