// sort-imports-ignore
import './fixtures/generalSchedule/installScheduleObserver';

import { expect, it } from 'vitest';

import type { ProbeForm } from '../../../../__tests__/differential-probe/types';
import { readSemanticTrace } from './fixtures/generalSchedule/readSemanticTrace';
import { replaySchedule } from './fixtures/generalSchedule/replaySchedule';
import { scheduleObservation } from './fixtures/generalSchedule/scheduleObservation';

/** Build the same reader cycle with a held formula or a type-selecting gate at its head. */
function createLoop(mixed: boolean): ProbeForm {
  return {
    name: mixed ? 'a gate and a formula' : 'two held formulas',
    schema: {
      type: 'object',
      properties: {
        a: mixed
          ? { type: 'number' }
          : { type: 'number', controls: { derived: 'Math.min(../b ?? 1, ../limit)' } },
        b: { type: 'number', controls: { derived: '../a ?? 1' } },
        limit: { type: 'number' },
        other: { type: 'number' },
        items: {
          type: 'array',
          items: { type: 'number' },
          controls: { derived: '../other === 2 ? [7] : []' },
        },
      },
      ...(mixed && {
        allOf: [{
          controls: { active: '@.permit(./limit) && ./b === 1' },
          properties: { a: { type: 'number', minimum: 0 } },
        }],
      }),
    },
    data: { a: 1, b: 1, limit: 1, other: 0, items: [] },
    context: {
      permit(limit: unknown) {
        if (limit === -1) throw new Error('gate refused its input');
        return limit === 1;
      },
    },
  };
}

it.each([
  ['retained', 1],
  ['full', 1],
  ['retained', 2],
  ['full', 2],
] as const)(
  'replays identical mixed loop facts in %s scheduling with extent request %s',
  (mode, other) => {
    const sweeps = [false, true].map((mixed) => {
      const form = createLoop(mixed);
      replaySchedule(form, mode);
      const mounted = scheduleObservation.loopRuns;
      const history: ProbeForm = { ...form, operations: [{ path: '/other', value: other }] };
      const frozen = replaySchedule(history, 'frozen');
      const current = replaySchedule(history, mode);
      expect(readSemanticTrace(current)).toEqual(readSemanticTrace(frozen));
      const calls = current.calls;
      const sweepCount = scheduleObservation.loopRuns - mounted;
      expect(calls).toEqual(replaySchedule(history, 'oracle').calls);
      if (other === 2) expect(current.layouts.length).toBeGreaterThan(current.solves);
      return sweepCount;
    });
    expect(sweeps).toEqual([0, 0]);
  },
);

it('restarts on a changed consumed value and retries a failing loop guard in later operations', () => {
  const initial = createLoop(true);
  replaySchedule(initial, 'retained');
  const mounted = scheduleObservation.loopRuns;
  const changed = replaySchedule({
    ...initial,
    operations: [{ path: '/limit', value: 2 }],
  }, 'retained');
  expect(scheduleObservation.loopRuns - mounted).toBe(1);
  expect(changed.calls).toContainEqual(['#/allOf/0/controls/active', expect.arrayContaining([2])]);

  const history: ProbeForm = {
    ...initial,
    operations: [
      { path: '/limit', value: 2 },
      { path: '/limit', value: -1 },
      { path: '/other', value: 1 },
      { path: '/limit', value: 1 },
    ],
  };
  const frozen = replaySchedule(history, 'frozen');
  const oracle = replaySchedule(history, 'oracle');
  const current = replaySchedule(history, 'retained');
  expect(readSemanticTrace(current)).toEqual(readSemanticTrace(frozen));
  expect(current.calls).toEqual(oracle.calls);
  expect(current.calls.filter((call) =>
    Array.isArray(call) && call[0] === '#/allOf/0/controls/active' && Array.isArray(call[1]) && call[1].includes(-1),
  )).toHaveLength(4);
  expect(current.boundaries[2]?.observation.reportMembers[0]).toHaveLength(1);
  expect(current.boundaries[3]?.observation.reportMembers[0]).toHaveLength(1);
});
