// sort-imports-ignore
import './fixtures/generalSchedule/installScheduleObserver';

import { expect, it, vi } from 'vitest';

import type { FieldNode } from '@/schema-form/core/surface';

import type { ProbeForm } from '../../../__tests__/differential-probe/types';
import { step } from '../../../__tests__/step-reference/step';
import type { Settlement } from '../../../__tests__/step-reference/types';
import { CandidateProjection } from '../utils/projection/candidate/CandidateProjection';
import { replaySchedule } from './fixtures/generalSchedule/replaySchedule';

it.each([true, false])(
  'preserves the cold diagnostic and report order through retries (first load fails: %s)',
  (firstLoadFails) => {
    const start = {
      diverges: firstLoadFails,
      ...(firstLoadFails ? {} : { a: 1, b: 1 }),
      ...Object.fromEntries(
        Array.from({ length: 16 }, (_, index) => [`plain${index}`, index]),
      ),
    };
    const operations: readonly [Settlement, Settlement, Settlement, Settlement] =
      firstLoadFails
        ? [
            { kind: 'context', value: { attempt: 1, recover: false } },
            { kind: 'context', value: { attempt: 2, recover: false } },
            { kind: 'context', value: { attempt: 3, recover: false } },
            { kind: 'context', value: { attempt: 4, recover: true } },
          ]
        : [
            { path: '/diverges', value: true },
            { path: '/plain0', value: 90 },
            { path: '/plain1', value: 91 },
            { path: '/diverges', value: false },
          ];
    let root: FieldNode | undefined;
    const form: ProbeForm = {
      name: 'incrementing peer formulas beside plain source edits',
      schema: {
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: {
              derived: '../diverges && !@.recover ? (../b ?? 0) + 1 : ../b',
            },
          },
          b: {
            type: 'number',
            controls: {
              derived: '../diverges && !@.recover ? (../a ?? 0) + 1 : ../a',
            },
          },
          diverges: { type: 'boolean' },
          ...Object.fromEntries(
            Object.keys(start)
              .filter((name) => name.startsWith('plain'))
              .sort()
              .map((name) => [name, { type: 'number' }]),
          ),
        },
      },
      data: start,
      context: { recover: false },
      operations,
      bindEngine: (mounted) => {
        if (mounted) root = mounted;
      },
    };

    const cold = replaySchedule(form, 'frozen');
    const reconciled: boolean[] = [];
    const begin = CandidateProjection.prototype.begin;
    const trace = vi.spyOn(CandidateProjection.prototype, 'begin').mockImplementation(function (this: CandidateProjection, input) {
      begin.call(this, input);
      const bindings = input.canonicalBindings;
      if (!bindings?.previous && [...(bindings?.installedEdits?.values() ?? [])]
        .some((source) => source?.path[0] === 'plain0'))
        reconciled.push(this.reach.children?.has('plain0') ?? false);
    });
    let retried: ReturnType<typeof replaySchedule>;
    try {
      retried = replaySchedule(form, 'retained');
    } finally {
      trace.mockRestore();
    }
    expect(retried).toEqual(cold);
    if (!firstLoadFails) expect(reconciled).toEqual([true, true]);
    expect(root?.find('/plain0')?.value).toBe(firstLoadFails ? 0 : 90);
    expect(root?.find('/plain1')?.value).toBe(firstLoadFails ? 1 : 91);

    const load = step(form.schema, undefined, {
      kind: 'load',
      value: start,
      context: form.context,
    });
    expect(load.error?.kind === 'solve').toBe(firstLoadFails);
    const failed = step(form.schema, load.state, operations[0]);
    const firstRetry = step(form.schema, failed.state, operations[1]);
    const retry = step(form.schema, firstRetry.state, operations[2]);
    const recovered = step(form.schema, retry.state, operations[3]);
    expect(retry.error?.kind).toBe('solve');
    expect(retry.error?.members.map(({ path }) => path)).toEqual(['/a', '/b']);
    const budget = retried.memberEffects[3];
    expect(budget).toMatchObject({
      checkpoint: 'callerOnly',
      budgets: [
        expect.objectContaining({
          phase: 'solve',
          participants: [
            expect.objectContaining({ path: '/a' }),
            expect.objectContaining({ path: '/b' }),
          ],
        }),
      ],
    });
    expect(retried.boundaries[3]?.output).toEqual(retry.readings.get('')?.output);
    expect(retried.boundaries[3]?.outputKeys).toEqual(
      Object.keys(retry.readings.get('')?.output ?? {}),
    );
    expect(retried.checkpoints[3]).toEqual([
      'firstSolveFailed',
      [...retry.readings.values()]
        .filter(({ isLive }) => isLive)
        .map(({ instance }) => instance),
    ]);
    expect(recovered.error).toBeUndefined();
    expect(retried.boundaries[4]?.output).toEqual(
      recovered.readings.get('')?.output,
    );
  },
);

it('matches a cold retry for two mutually incrementing formulas beside plain fields', () => {
  const plain = Object.fromEntries(
    Array.from({ length: 64 }, (_, index) => `plain${index}`)
      .sort()
      .map((name, index) => [name, index]),
  );
  const data = { a: 1, b: 1, ...plain };
  const writes: readonly [Settlement, Settlement] = [
    { path: '/a', value: 2 },
    { path: '/plain0', value: 90 },
  ];
  const form: ProbeForm = {
    name: 'two unconditionally incrementing peers',
    schema: {
      type: 'object',
      properties: {
        a: { type: 'number', controls: { derived: '../b + 1' } },
        b: { type: 'number', controls: { derived: '../a + 1' } },
        ...Object.fromEntries(
          Object.keys(plain).map((name) => [name, { type: 'number' }]),
        ),
      },
    },
    data,
    operations: writes,
  };
  const load = step(form.schema, undefined, { kind: 'load', value: data });
  expect(load.error).toBeUndefined();
  const failed = step(form.schema, load.state, writes[0]);
  const retry = step(form.schema, failed.state, writes[1]);
  expect(failed.error?.kind).toBe('solve');
  expect(retry.error?.kind).toBe('solve');
  expect(retry.error?.members.map(({ path }) => path)).toEqual(['/a', '/b']);

  const cold = replaySchedule(form, 'frozen');
  const retained = replaySchedule(form, 'retained');
  expect(retained).toEqual(cold);
  expect(retained.boundaries[2]?.output).toEqual(retry.readings.get('')?.output);
  expect(retained.boundaries[2]?.outputKeys).toEqual(
    Object.keys(retry.readings.get('')?.output ?? {}),
  );
  expect(retained.checkpoints[2]).toEqual([
    'firstSolveFailed',
    [...retry.readings.values()]
      .filter(({ isLive }) => isLive)
      .map(({ instance }) => instance),
  ]);
});
