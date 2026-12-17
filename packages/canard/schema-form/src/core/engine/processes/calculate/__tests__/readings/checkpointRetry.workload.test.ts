// sort-imports-ignore
import './fixtures/generalSchedule/installScheduleObserver';

import { expect, it } from 'vitest';

import type { ProbeForm } from '../../../../__tests__/differential-probe/types';
import { step } from '../../../../__tests__/step-reference/step';
import type { Settlement } from '../../../../__tests__/step-reference/types';
import { replaySchedule } from './fixtures/generalSchedule/replaySchedule';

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
