import { expect, it } from 'vitest';

import { copyState } from './copyState';
import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { generateForm } from './generateForm';
import { play } from './play';
import { selectGeneratedSeeds } from './selectGeneratedSeeds';
import { step } from './step';
import type {
  HandlerContext,
  Operation,
  Schema,
  State,
  Switches,
} from './types';

it('replays both discriminator transitions at each batch prefix', () => {
  const field = {
    type: 'object',
    properties: { x: { type: 'number' } },
  } as const;
  const schema: Schema = {
    type: 'object',
    properties: { tag: { type: 'string' }, sibling: { type: 'string' } },
    controls: { discriminator: 'tag' },
    oneOf: [
      {
        properties: {
          tag: { const: 'simple' },
          p: { ...field, options: { terminal: true } },
        },
      },
      { properties: { tag: { const: 'parts' }, p: field } },
    ],
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { tag: 'parts', p: { x: '2' }, sibling: 'same' },
  });
  const host = loaded.readings.get('/p')?.instance;
  const child = loaded.readings.get('/p/x')?.instance;
  const sibling = loaded.readings.get('/sibling')?.instance;
  const operations = [
    { path: '/tag', value: 'simple' },
    { path: '/p', value: { x: '3' } },
    { path: '/tag', value: 'parts' },
    { path: '/tag', value: 'simple' },
  ] as const satisfies readonly Operation[];
  let previous = loaded;
  const calls: unknown[] = [];
  for (const [index, operation] of operations.entries()) {
    const result = step(schema, previous.state, operation);
    calls.push(...result.calls);
    const batch = step(schema, loaded.state, {
      kind: 'batch',
      writes: operations.slice(0, index + 1),
    });
    expect(batch).toEqual({ ...result, calls });
    expect(
      step(schema, structuredClone(previous.state), operation, {}, index + 1),
    ).toEqual(result);
    expect(result.readings.get('/p')?.instance).toBe(host);
    expect(result.readings.get('/sibling')?.instance).toBe(sibling);
    expect(result.readings.get('/p')?.strategy).toBe(
      index === 2 ? 'branch' : 'terminal',
    );
    expect(result.readings.get('/p')?.value).toEqual(
      [{ x: 2 }, { x: '3' }, { x: 3 }, { x: 3 }][index],
    );
    if (index === 2)
      expect(result.readings.get('/p/x')?.instance).not.toBe(child);
    else expect(result.readings.has('/p/x')).toBe(false);
    previous = result;
  }
});

it('replays a captured editor verdict with a moving branch veto', () => {
  const field = {
    type: 'object',
    properties: { x: { type: 'number' } },
    presentation: { FieldInput: () => null },
  } as const;
  const schema: Schema = {
    type: 'object',
    properties: {
      veto: { type: 'boolean' },
      p: field,
      unrelated: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: './veto' },
        properties: { p: { options: { terminal: false } } },
      },
    ],
  };
  const verdicts: string[] = [];
  const loaded = step(
    schema,
    undefined,
    { kind: 'load', value: { veto: false, p: { x: '2' } } },
    {
      terminalVerdict: (declaration, path) => {
        if (!declaration.presentation) return false;
        verdicts.push(path);
        return true;
      },
    },
  );
  const updated = step(schema, loaded.state, { path: '/unrelated', value: 9 });
  const opened = step(schema, updated.state, { path: '/veto', value: true });
  expect(
    step(schema, copyState(updated.state), { path: '/veto', value: true }),
  ).toEqual(opened);
  expect(opened.readings.get('/p')).toMatchObject({
    instance: loaded.readings.get('/p')?.instance,
    strategy: 'branch',
    output: { x: 2 },
  });
  const reclosed = step(schema, opened.state, { path: '/veto', value: false });
  expect(reclosed.readings.get('/p')).toMatchObject({
    instance: loaded.readings.get('/p')?.instance,
    strategy: 'terminal',
    output: { x: 2 },
  });
  expect(reclosed.readings.has('/p/x')).toBe(false);
  expect(verdicts).toHaveLength(1);
});

it('opens the addressed row after an insertion without rebinding its siblings', () => {
  const field = {
    type: 'object',
    properties: { x: { type: 'number' } },
  } as const;
  const schema: Schema = {
    type: 'array',
    items: {
      type: 'object',
      properties: { close: { type: 'boolean' }, p: field },
      allOf: [
        {
          controls: { active: './close' },
          properties: { p: { options: { terminal: true } } },
        },
      ],
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: [
      { close: true, p: { x: '2' } },
      { close: false, p: { x: 3 } },
    ],
  });
  const inserted = step(schema, loaded.state, {
    kind: 'insert',
    path: '',
    index: 0,
    value: { close: false, p: { x: 1 } },
  });
  const opened = step(schema, inserted.state, {
    path: '/1/close',
    value: false,
  });
  expect(opened.readings.get('/1/p')).toMatchObject({
    instance: loaded.readings.get('/0/p')?.instance,
    strategy: 'branch',
    output: { x: 2 },
  });
  expect(opened.readings.get('/2/p/x')).toEqual(loaded.readings.get('/1/p/x'));
  expect(opened.readings.get('/0/p/x')).toEqual(
    inserted.readings.get('/0/p/x'),
  );
});

it('switches an array item on its surviving handle, then replaces its type', () => {
  const field = {
    type: 'object',
    properties: { x: { type: 'number' } },
  } as const;
  const schema: Schema = {
    type: 'object',
    properties: {
      close: { type: 'boolean' },
      replace: { type: 'boolean' },
      list: {
        type: 'array',
        allOf: [
          {
            controls: { active: '../replace' },
            items: { type: 'array', items: { type: 'number' }, default: [7] },
          },
          {
            controls: { active: '!../replace && ../close' },
            items: { ...field, options: { terminal: true } },
          },
          { controls: { active: '!../replace && !../close' }, items: field },
        ],
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { close: true, replace: false, list: [{ x: '2' }] },
  });
  const item = loaded.readings.get('/list/0')!;
  const opened = step(schema, loaded.state, { path: '/close', value: false });
  expect(opened.readings.get('/list/0')).toMatchObject({
    instance: item.instance,
    strategy: 'branch',
    output: { x: 2 },
  });
  const moved = step(schema, opened.state, {
    kind: 'insert',
    path: '/list',
    index: 0,
    value: { x: 1 },
  });
  expect(moved.readings.get('/list/1')?.instance).toBe(item.instance);
  const replaced = step(schema, moved.state, { path: '/replace', value: true });
  expect(replaced.readings.get('/list/1')).toMatchObject({
    nodeType: 'array',
    output: [7],
  });
  expect(replaced.readings.get('/list/1')?.instance).not.toBe(item.instance);
  expect(
    step(schema, replaced.state, {
      kind: 'setHeld',
      instance: item.instance,
      value: { x: 4 },
    }).warnings,
  ).toEqual(['detached-write']);
});

it('routes reset and reaction targets through the currently selected shape', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      close: { type: 'boolean' },
      trigger: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            value ? { '/p/x': value, '/other': value } : undefined,
        },
      },
      other: { type: 'number' },
      p: {
        type: 'object',
        properties: { x: { type: 'number' }, y: { type: 'number' } },
        options: { virtual: { pair: { fields: ['x', 'y'] } } },
      },
    },
    allOf: [
      {
        controls: { active: './close' },
        properties: { p: { options: { terminal: true } } },
      },
    ],
  };
  const value = { close: false, trigger: 0, other: 1, p: { x: 2, y: 3 } };
  const loaded = step(schema, undefined, { kind: 'load', value });
  expect(loaded.readings.get('/p/pair')?.value).toEqual([2, 3]);
  const closed = step(schema, loaded.state, { path: '/close', value: true });
  expect(closed.readings.has('/p/pair')).toBe(false);
  expect(
    step(schema, closed.state, { path: '/p/x', value: 9 }).readings,
  ).toEqual(closed.readings);
  const refused = step(schema, closed.state, { path: '/trigger', value: 9 });
  expect(refused.failures).toEqual([
    expect.objectContaining({ kind: 'injectTarget', path: '/p/x' }),
  ]);
  expect(refused.readings.get('/other')?.value).toBe(1);
  const edited = step(schema, refused.state, {
    path: '/p',
    value: { x: 7, y: 8 },
  });
  expect(
    step(schema, edited.state, { kind: 'reset', path: '/p/x' }).readings,
  ).toEqual(edited.readings);
  const reset = step(schema, edited.state, { kind: 'reset', path: '/p' });
  expect(reset.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    output: { x: 2, y: 3 },
  });
  const opened = step(schema, reset.state, { path: '/close', value: false });
  expect(opened.readings.get('/p/pair')?.value).toEqual([2, 3]);
  expect(
    step(schema, reset.state, { kind: 'load', value }).readings.get('/p/pair')
      ?.value,
  ).toEqual([2, 3]);
});

it.each(['anyOf', 'allOf'])(
  'opens only after the terminal statement leaves a selected %s',
  (keyword) => {
    const field = {
      type: 'object',
      properties: { x: { type: 'number' } },
    } as const;
    const schema: Schema = {
      type: 'object',
      properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
      [keyword]: [
        {
          controls: { active: './a' },
          properties: { p: { ...field, options: { terminal: true } } },
        },
        { controls: { active: './b' }, properties: { p: field } },
      ],
    };
    const terminal = step(schema, undefined, {
      kind: 'load',
      value: { a: true, b: false, p: { x: '2' } },
    });
    const both = step(schema, terminal.state, { path: '/b', value: true });
    const branch = step(schema, both.state, { path: '/a', value: false });
    const neither = step(schema, branch.state, { path: '/b', value: false });
    expect(both.readings.get('/p')).toEqual(terminal.readings.get('/p'));
    expect(branch.readings.get('/p')).toMatchObject({
      instance: terminal.readings.get('/p')?.instance,
      strategy: 'branch',
      value: { x: 2 },
    });
    expect(branch.readings.get('/p/x')?.keptSource).toBe('2');
    expect(neither.readings.get('/p')?.strategy).toBeUndefined();
    expect(neither.readings.get('/p/x')?.isLive).toBe(false);
  },
);

it('switches a host fragment in both directions and leaves the snapshot unchanged by terminal array edits', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      close: { type: 'boolean' },
      p: {
        type: 'array',
        items: { type: 'string' },
        allOf: [
          { controls: { active: '../close' }, options: { terminal: true } },
        ],
      },
    },
  };
  const first = step(schema, undefined, {
    kind: 'load',
    value: { close: false, p: ['A', 'B'] },
  });
  const aligned = step(schema, first.state, {
    kind: 'remove',
    path: '/p',
    index: 0,
  });
  const terminal = step(schema, aligned.state, { path: '/close', value: true });
  const pushed = step(schema, terminal.state, {
    kind: 'push',
    path: '/p',
    value: 'C',
  });
  expect(pushed.readings.get('/p')).toMatchObject({
    strategy: 'terminal',
    keptSource: ['B', 'C'],
  });
  expect(pushed.readings.has('/p/1')).toBe(false);
  const opened = step(schema, pushed.state, { path: '/close', value: false });
  expect(opened.readings.get('/p')).toMatchObject({
    strategy: 'branch',
    output: ['B', 'C'],
  });
  expect(opened.state.arrayOrigins).toEqual(aligned.state.arrayOrigins);
  expect(opened.state.loadSnapshot).toEqual(first.state.loadSnapshot);
  const edited = step(schema, opened.state, { path: '/p/0', value: 'changed' });
  const reset = step(schema, edited.state, { kind: 'reset', path: '/p/0' });
  expect(reset.readings.get('/p/0')?.value).toBe('B');
});

/**
 * Read the whole state, including the last readings retained for failure recovery.
 * @param schema - Ordered declarations and their options.
 * @param switches - Execution policy supplied by the caller.
 * @param state - Effective persistent input to the next operation.
 * @returns Observable whole state before the next operation.
 */
function wholeState(schema: Schema, switches: Switches, state: State) {
  return {
    schema,
    switches,
    context: state.failedReadings
      ? {
          requested: state.context,
          committed: state.committedCallbacks?.context,
        }
      : state.context,
    load: state.loadSnapshot,
    arrayOrigins: state.arrayOrigins,
    sources: state.sources,
    memory: { ...state.memory, failedReadings: state.failedReadings },
    commit: state.committed,
    callbackSchemas: state.committedCallbacks?.schemas,
    nextInstance: state.nextInstance,
  };
}

it.each([
  0, 25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375,
])('replays equal whole states for forms beginning at %i', (start) => {
  const seeds = selectGeneratedSeeds(
    start,
    Math.min(start + 25, 380),
    (seed) => [
      ...generateForm(seed).features,
      seed % 2 === 1
        ? 'undecided gates start live'
        : 'undecided gates start inactive',
    ],
  );
  for (const seed of seeds) {
    const { schema, operations } = generateForm(seed);
    const otherSchema = { type: 'object', ...schema };
    const switches = { undecidedDirectStartsLive: seed % 2 === 1 };
    const otherSwitches = { ...switches };
    let left: State | undefined;
    let right = step(
      otherSchema,
      undefined,
      {
        kind: 'load',
        value: {},
        context: { prior: seed + 1 },
      },
      otherSwitches,
    ).state;
    for (const [index, { operation }] of operations.entries()) {
      const message = 'form ' + seed + ', operation ' + index;
      if (left)
        expect(wholeState(schema, switches, left), message).toEqual(
          wholeState(otherSchema, otherSwitches, right),
        );
      const input =
        'kind' in operation && operation.kind === 'load'
          ? { ...operation, context: { epoch: seed } }
          : operation;
      const result = step(schema, left, input, switches);
      const replay = step(
        otherSchema,
        structuredClone(right),
        structuredClone(input),
        otherSwitches,
      );
      expect(replay, message).toEqual(result);
      left = result.state;
      right = replay.state;
    }
  }
});

it('equal current values and sources still reset to their respective last loads', () => {
  const schema = { type: 'object', properties: { v: { type: 'number' } } };
  const left = play(schema, { v: 1 }, { path: '/v', value: 3 });
  const right = play(schema, { v: 2 }, { path: '/v', value: 3 });
  expect(left.readings.get('/v')?.output).toBe(3);
  expect(right.readings).toEqual(left.readings);
  const { load: leftLoad, ...leftRest } = wholeState(schema, {}, left.state);
  const { load: rightLoad, ...rightRest } = wholeState(schema, {}, right.state);
  expect(leftRest).toEqual(rightRest);
  expect(leftLoad).toEqual({ v: 1 });
  expect(rightLoad).toEqual({ v: 2 });
  const reset = { kind: 'reset', path: '/v' } satisfies Parameters<
    typeof step
  >[2];
  expect(step(schema, left.state, reset).readings.get('/v')?.output).toBe(1);
  expect(step(schema, right.state, reset).readings.get('/v')?.output).toBe(2);
});

it('a handler reads the current context when its field appears', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      w: {
        type: JSON_VALUE_TYPES,
        controls: {
          active: '../on === true',
          injectTo: (_value: unknown, ctx: HandlerContext) => ({
            '/out': ctx.context.k,
          }),
        },
      },
      out: { type: JSON_VALUE_TYPES },
    },
  };
  const left = step(schema, undefined, {
    kind: 'load',
    value: { on: false },
    context: { k: 1 },
  });
  const right = step(schema, undefined, {
    kind: 'load',
    value: { on: false },
    context: { k: 2 },
  });
  const { context: leftContext, ...leftRest } = wholeState(
    schema,
    {},
    left.state,
  );
  const { context: rightContext, ...rightRest } = wholeState(
    schema,
    {},
    right.state,
  );
  expect(leftRest).toEqual(rightRest);
  expect(leftContext).toEqual({ k: 1 });
  expect(rightContext).toEqual({ k: 2 });
  const open = { path: '/on', value: true };
  expect(step(schema, left.state, open).readings.get('/out')?.output).toBe(1);
  expect(step(schema, right.state, open).readings.get('/out')?.output).toBe(2);
});
