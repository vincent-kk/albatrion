import { expect, it } from 'vitest';

import { createEngine } from '../../../../__tests__/differential-probe/engine/createEngine';
import { readDiagnostics } from '../../../../__tests__/differential-probe/engine/readDiagnostics';
import { runBoundary } from '../../../../__tests__/differential-probe/engine/runBoundary';
import { readReferenceDiagnostics } from '../../../../__tests__/differential-probe/reference/readReferenceDiagnostics';
import { step } from '../../../../__tests__/step-reference/step';
import { blockedDownstream } from './fixtures/generalSchedule/blockedDownstream';

it('blocks a downstream gate after exhaustion restores its previous input', () => {
  const form = blockedDownstream;
  const write = form.operations[0];
  const load = { kind: 'load', value: form.data } as const;
  const engine = createEngine(form);
  runBoundary(engine, load, true, undefined);
  expect(engine.root.outputValue).toEqual(form.data);
  runBoundary(engine, write, false, engine.root.outputValue);
  expect(engine.root.outputValue).toEqual(form.data);
  const budget = [
    { kind: 'budget', members: [{ path: '/a' }, { path: '/b' }] },
  ];
  // The last wave changed the formula of b and the condition of g, which both read a.
  expect(readDiagnostics(engine.reports)).toMatchObject([
    { kind: 'budget', members: [{ path: '/b' }, { path: '/g' }] },
  ]);

  const loaded = step(form.schema, undefined, load);
  expect(loaded.readings.get('')?.output).toEqual(form.data);
  const result = step(form.schema, loaded.state, write);
  expect(result.readings.get('')?.output).toEqual({ t: true, a: 1, b: 1 });
  expect(result.readings.get('/g')?.isLive).toBe(false);
  expect(
    readReferenceDiagnostics([{ previous: loaded.state, result }]),
  ).toEqual(budget);
});
