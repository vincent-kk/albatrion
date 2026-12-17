import { expect, it } from 'vitest';

import { arraySlots } from './arraySlots';
import { compileSchema } from './compileSchema';
import { copySources } from './copySources';
import { createLineage } from './createLineage';
import { createSlot } from './createSlot';
import { createLoopRing } from './fixtures/createLoopRing';
import { indexReadings } from './indexReadings';
import { listFields } from './listFields';
import { type SolveContext, type SolveRegisters, solve } from './solve';
import { solveLayout } from './solveLayout';
import { step } from './step';

it('settles a 33-gate ring beside a growing derived array', () => {
  const { schema, value } = createLoopRing(33);
  const loaded = step(schema, undefined, { kind: 'load', value });
  const result = step(schema, loaded.state, { path: '/on', value: true });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/c')?.output).toBe(33);
  expect(result.readings.get('/arr')?.output).toEqual([0]);
  const fresh = step(schema, undefined, {
    kind: 'load',
    value: { ...value, on: true },
  });
  expect(fresh.error).toBeUndefined();
  expect(fresh.readings.get('/c')?.output).toBe(33);
  expect(fresh.readings.get('/arr')?.output).toEqual([0]);
});

it('charges the ring again when discovery binds its first item reader', () => {
  const { schema, value } = createLoopRing(33, true);
  const loaded = step(schema, undefined, { kind: 'load', value });
  const result = step(schema, loaded.state, { path: '/on', value: true });
  const members = [
    '/c',
    ...Array.from({ length: 33 }, (_, index) => `/b${33 - index}`),
  ];
  expect(result.error?.kind).toBe('solve');
  expect(result.error?.members.map(({ path }) => path)).toEqual(members);
  expect(result.readings.get('/c')?.output).toBe(29);
  expect(result.readings.get('/arr')?.output).toEqual([{ x: 0 }]);
});

it('exhausts the same ring on a narrow write, a whole write and a fresh load', () => {
  const { schema, value } = createLoopRing(33, true);
  const loaded = step(schema, undefined, { kind: 'load', value });
  const next = { ...value, on: true };
  const edited = step(schema, loaded.state, { path: '/on', value: true });
  const whole = step(schema, loaded.state, { path: '', value: next });
  const fresh = step(schema, undefined, { kind: 'load', value: next });
  const members = [
    '/c',
    ...Array.from({ length: 33 }, (_, index) => `/b${33 - index}`),
  ];
  for (const result of [edited, whole, fresh]) {
    expect(result.error?.kind).toBe('solve');
    expect(result.error?.members.map(({ path }) => path)).toEqual(members);
    expect(result.readings.get('/c')?.output).toBe(29);
    expect(result.readings.get('/arr')?.output).toEqual([{ x: 0 }]);
  }
});

it('does not restart unrelated converged rings during array discovery', () => {
  for (let size = 2; size <= 12; size += 2) {
    const { schema, value } = createLoopRing(size);
    const loaded = step(schema, undefined, { kind: 'load', value });
    const sweeps: (readonly string[])[] = [];
    const result = step(
      schema,
      loaded.state,
      { path: '/on', value: true },
      {},
      size,
      (event) => {
        if (event.kind === 'solve') sweeps.push(event.sweptLoopPaths);
      },
    );
    expect(result.readings.get('/c')?.output).toBe(size);
    expect(sweeps.length).toBeGreaterThan(1);
    expect(sweeps[0]).toEqual([
      '/c',
      ...Array.from({ length: size }, (_, index) => `/b${size - index}`),
    ]);
    expect(sweeps.slice(1).flat()).toEqual([]);
  }
});

it('charges only the reached ring again when discovery binds a reader', () => {
  for (let size = 2; size <= 12; size++) {
    const reached = createLoopRing(size, true);
    const untouched = createLoopRing(size);
    const schema = {
      type: 'object',
      properties: { reached: reached.schema, untouched: untouched.schema },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { reached: reached.value, untouched: untouched.value },
    });
    const root = copySources(loaded.state.sources);
    const reachedSlot = root.children.get('reached');
    const trigger = reachedSlot?.children.get('on');
    const reachedFormula = reachedSlot?.children.get('c');
    const untouchedFormula = root.children.get('untouched')?.children.get('c');
    if (!trigger || !reachedFormula || !untouchedFormula)
      throw new Error('Missing ring sources');
    trigger.raw = true;
    let next = loaded.state.nextInstance;
    const registers: SolveRegisters = {
      loopBudget: new Map(),
      tupleEvaluations: new Map(),
    };
    const sweeps: (readonly string[])[] = [];
    const charges: (number | undefined)[][] = [];
    const solved = solveLayout(
      compileSchema(schema),
      root,
      {
        previous: indexReadings(loaded.readings),
        keys: loaded.state.memory.keys,
        whole: new Set(),
        context: loaded.state.context,
        shuffle: (values) => [...values],
        trace(event) {
          if (event.kind !== 'solve') return;
          sweeps.push(event.sweptLoopPaths);
          charges.push(
            [reachedFormula, untouchedFormula].map(
              ({ id }) =>
                [...registers.loopBudget].find(([key]) =>
                  key.startsWith(`${id}:`),
                )?.[1].count,
            ),
          );
        },
      },
      () => next++,
      createLineage([]),
      new Map(),
      new Map(),
      registers,
    );
    const members = [
      '/c',
      ...Array.from({ length: size }, (_, index) => `/b${size - index}`),
    ];
    const reachedMembers = members.map((path) => '/reached' + path);
    const untouchedMembers = members.map((path) => '/untouched' + path);
    expect(solved.error).toBeUndefined();
    expect(solved.projection.readings.get('/reached/c')?.output).toBe(size);
    expect(solved.projection.readings.get('/untouched/c')?.output).toBe(size);
    expect(solved.projection.readings.get('/reached/arr')?.output).toEqual([
      { x: 0 },
    ]);
    expect([...(sweeps[0] ?? [])].sort()).toEqual(
      [...reachedMembers, ...untouchedMembers].sort(),
    );
    expect(sweeps.slice(1).flat()).toEqual(reachedMembers);
    expect(charges).toEqual([
      [size + 1, size + 1],
      [2 * (size + 1), size + 1],
    ]);
  }
});

it('starts reached mutually exclusive gates suppressed after an environment change', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'number', controls: { active: '@.open && ../b !== 1' } },
      b: { type: 'number', controls: { active: '../a !== 1' } },
      other: { type: 'number' },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { a: 1, b: 1 },
    context: { open: false },
  });
  expect(loaded.readings.get('')?.output).toEqual({ b: 1 });
  const opened = step(schema, loaded.state, {
    kind: 'context',
    value: { open: true },
  });
  expect(opened.readings.get('')?.output).toEqual({ a: 1 });
  const edited = step(schema, opened.state, { path: '/other', value: 1 });
  expect(edited.readings.get('')?.output).toEqual({ a: 1, other: 1 });
});

it('retries a throwing gate in an otherwise unchanged loop on the next operation', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'number', controls: { active: '@.permit(../b)' } },
      b: { type: 'number', controls: { active: '../a === 1' } },
      other: { type: 'number' },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { a: 1, b: 1 },
    context: {
      permit() {
        throw new Error('gate failed');
      },
    },
  });
  const report = { path: '/a', kind: 'gate', cause: new Error('gate failed') };
  expect(loaded.failures).toEqual([expect.objectContaining(report)]);
  const edited = step(schema, loaded.state, { path: '/other', value: 1 });
  expect(edited.failures).toEqual([expect.objectContaining(report)]);
  expect(edited.readings.get('')?.output).toEqual({ other: 1 });
});

it('restarts the whole closed component and both sides of a broken return path', () => {
  const template = compileSchema({
    type: 'object',
    properties: {
      p: {
        type: 'number',
        controls: { derived: '(../p ?? 0) * 0 + (../items/0 ?? 1)' },
      },
      q: {
        type: 'number',
        controls: { derived: '(../q ?? 0) * 0 + (../p === undefined ? 1 : 2)' },
      },
      items: {
        type: 'array',
        items: { type: 'number', controls: { derived: '/q' } },
      },
    },
  });
  let next = 0;
  const allocate = () => next++;
  const lineage = createLineage([]);
  const root = createSlot(template, allocate, lineage);
  const array = root.children.get('items');
  const item = template.properties.get('items')?.items;
  if (!array || !item) throw new Error('Missing item template');
  const registers: SolveRegisters = {
    loopBudget: new Map(),
    tupleEvaluations: new Map(),
  };
  const swept: (readonly string[])[] = [];
  const context: SolveContext = {
    previous: new Map(),
    keys: new Map(),
    whole: new Set(),
    context: {},
    shuffle: (values) => [...values],
    trace: (event) => {
      if (event.kind === 'solve') swept.push(event.sweptLoopPaths);
    },
  };
  const before = solve(listFields(template, root), context, registers);
  expect(before.projection.readings.get('/p')?.output).toBe(1);
  array.raw = [0];
  array.itemCount = 1;
  arraySlots(array).set('0', createSlot(item, allocate, lineage));
  const closed = solve(listFields(template, root), context, registers);
  expect(closed.error).toBeUndefined();
  expect(closed.projection.readings.get('/p')?.output).toBe(2);
  expect(closed.projection.readings.get('/items/0')?.output).toBe(2);
  arraySlots(array).delete('0');
  array.raw = undefined;
  delete array.itemCount;
  const split = solve(listFields(template, root), context, registers);
  expect(split.error).toBeUndefined();
  expect(split.projection.readings.get('/p')?.output).toBe(1);
  expect(split.projection.readings.get('/q')?.output).toBe(2);
  expect(swept).toEqual([
    ['/p', '/q'],
    ['/p', '/q', '/items/0'],
    ['/p', '/q'],
  ]);
});
