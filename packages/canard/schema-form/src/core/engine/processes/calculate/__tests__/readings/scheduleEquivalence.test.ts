// sort-imports-ignore
import './fixtures/generalSchedule/installScheduleObserver';

import { expect, it } from 'vitest';

import type { ProbeForm, ProbeOperation } from '../../../../__tests__/differential-probe/types';
import { changingReturnEdge } from './fixtures/generalSchedule/changingReturnEdge';
import { heldLoopDiscovery } from './fixtures/generalSchedule/heldLoopDiscovery';
import { heldLoopRestart } from './fixtures/generalSchedule/heldLoopRestart';
import { replaySchedule } from './fixtures/generalSchedule/replaySchedule';
import { scheduleObservation } from './fixtures/generalSchedule/scheduleObservation';

it('keeps the canonical charges when an already held loop skips physical sweeps', () => {
  const general = replaySchedule(heldLoopDiscovery, 'frozen');
  const fullRuns = scheduleObservation.loopRuns;
  const retained = replaySchedule(heldLoopDiscovery, 'retained');
  expect(retained).toEqual(general);
  expect(scheduleObservation.loopRuns).toBeLessThan(fullRuns);
});

it('keeps carried charges when discovery restarts a held loop', () => {
  const general = replaySchedule(heldLoopRestart, 'frozen');
  const retained = replaySchedule(heldLoopRestart, 'retained');
  expect(retained.layouts.length).toBeGreaterThan(retained.solves);
  expect(general.boundaries.at(-1)?.output).toEqual({
    grow: true,
    a: 2,
    b: 2,
    items: [{ score: 1 }],
  });
  expect(general.layouts.at(-1)).toMatchObject({
    charges: expect.arrayContaining([
      [expect.any(String), expect.objectContaining({ count: 3 })],
    ]),
  });
  expect(retained.layouts.at(-1)).toEqual(general.layouts.at(-1));
  expect(retained).toEqual(general);
});

it('replays a gate and formula together after independent array discovery', () => {
  const form: ProbeForm = {
    name: 'gate and formula in one loop beside a growing array',
    schema: {
      type: 'object',
      properties: {
        a: { type: 'number', controls: { active: '../b !== 0' } },
        b: { type: 'number', controls: { derived: '../a ?? 1' } },
        grow: { type: 'boolean' },
        items: {
          type: 'array',
          items: { type: 'number' },
          controls: { derived: '../grow ? [7] : []' },
        },
      },
    },
    data: { a: 1, b: 1, grow: false, items: [] },
    operations: [{ path: '/grow', value: true }],
  };
  const general = replaySchedule(form, 'frozen');
  const retained = replaySchedule(form, 'retained');
  expect(general.layouts.length).toBeGreaterThan(general.solves);
  expect(general.boundaries.at(-1)?.output).toEqual({
    a: 1,
    b: 1,
    grow: true,
    items: [7],
  });
  expect(retained).toEqual(general);
});

it('restarts a loop when discovery changes an incoming value on the same edge', () => {
  const form: ProbeForm = {
    name: 'new array item interpretation changes a consumed value',
    schema: {
      type: 'object',
      properties: {
        a: {
          type: 'number',
          controls: {
            derived: '../items/0 === null ? 2 : Math.min(../b ?? 1, 1)',
          },
        },
        b: { type: 'number', controls: { derived: '../a ?? 1' } },
        grow: { type: 'boolean' },
        items: {
          type: 'array',
          items: { type: 'number' },
          controls: { derived: '../grow ? ["bad"] : []' },
        },
      },
    },
    data: { a: 1, b: 1, grow: false, items: [] },
    operations: [{ path: '/grow', value: true }],
  };
  const general = replaySchedule(form, 'frozen');
  expect(general.layouts.length).toBeGreaterThan(general.solves);
  expect(general.boundaries.at(-1)?.output).toEqual({
    a: 2,
    b: 2,
    grow: true,
    items: [null],
  });
  expect(replaySchedule(form, 'retained')).toEqual(general);
});

it('rebinds the register table when a discovered position changes a return edge', () => {
  const general = replaySchedule(changingReturnEdge, 'frozen');
  const retained = replaySchedule(changingReturnEdge, 'retained');
  expect(retained.layouts.length).toBeGreaterThan(retained.solves);
  expect(retained).toEqual(general);
});

it('invalidates an edgeless graph when an inserted item installs a writer', () => {
  const form: ProbeForm = {
    name: 'positional source installs a formula read by an existing field',
    schema: {
      type: 'object',
      properties: {
        total: { type: 'number', controls: { derived: '../items/0 ?? 1' } },
        items: {
          type: 'array',
          items: { type: 'number', controls: { derived: '2' } },
        },
      },
    },
    data: { total: 1, items: [] },
    operations: [
      { kind: 'insert', path: '/items', index: 0, value: 0 },
      { kind: 'remove', path: '/items', index: 0 },
      { kind: 'insert', path: '/items', index: 0, value: 0 },
    ],
  };
  const general = replaySchedule(form, 'frozen');
  expect(general.boundaries.at(-1)?.output).toEqual({ total: 2, items: [2] });
  expect(replaySchedule(form, 'retained')).toEqual(general);
});

it('withdraws a certificate when a new writer preserves its consumed value', () => {
  const form: ProbeForm = {
    name: 'new writer supplies the previous fallback value',
    schema: {
      type: 'object',
      properties: {
        total: { type: 'number', controls: { derived: '../items/0 ?? 1' } },
        items: {
          type: 'array',
          options: { omitTrailingEmpty: true },
          items: { type: 'number', controls: { derived: 'undefined' } },
        },
      },
    },
    data: { total: 1, items: [] },
    operations: [{ kind: 'insert', path: '/items', index: 0, value: undefined }],
  };
  const general = replaySchedule(form, 'frozen');
  expect(replaySchedule(form, 'retained')).toEqual(general);
  expect(scheduleObservation.work.substituted).toBe(0);
});

it('retires completed array certificates through repeated positional churn', () => {
  const operations: ProbeOperation[] = [];
  for (let cycle = 0; cycle < 24; cycle++)
    operations.push(
      { kind: 'insert', path: '/items', index: 0, value: 1 },
      { kind: 'remove', path: '/items', index: 0 },
    );
  const form: ProbeForm = {
    name: 'held array certificates',
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { type: 'number', controls: { derived: '1' } },
        },
      },
    },
    data: { items: [1, 1, 1] },
    operations,
  };
  const general = replaySchedule(form, 'frozen');
  expect(replaySchedule(form, 'retained')).toEqual(general);
  expect(scheduleObservation.certificateSizes).toEqual([
    3,
    ...Array.from({ length: 24 }, () => [4, 3]).flat(),
  ]);
});
