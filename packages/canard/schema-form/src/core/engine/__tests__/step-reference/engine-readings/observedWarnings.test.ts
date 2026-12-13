import { expect, it } from 'vitest';

import { isArrayNode } from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';

import { createEngine } from '../../differential-probe/engine/createEngine';
import { runBoundary } from '../../differential-probe/engine/runBoundary';
import { spySettlement } from '../../differential-probe/engine/spySettlement';
import { runForm } from '../../differential-probe/runForm';
import { step } from '../step';
import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { readEngineWarnings } from './fixtures/strategy/readEngineWarnings';
import { readReferenceWarnings } from './fixtures/strategy/readReferenceWarnings';
import type { StrategyHistory } from './fixtures/strategy/types';

it('retains the transient misfit warning of the first batch member', () => {
  const schema = { type: 'object', properties: { n: { type: 'number' } } };
  const data = { n: 1 };
  const load = { kind: 'load', value: data } as const;
  const batch = {
    kind: 'batch',
    writes: [
      { path: '/n', value: 'bad' },
      { path: '/n', value: 2 },
    ],
  } as const;
  const engine = createEngine({ name: 'transient misfit', schema, data });
  expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
    threw: false,
  });
  const result = runBoundary(engine, batch, false, undefined);
  expect(result.exit).toStrictEqual({ threw: false });
  expect(result.intermediate.map(({ misfit }) => misfit)).toStrictEqual([
    [
      ['', false],
      ['/n', true],
    ],
    [
      ['', false],
      ['/n', false],
    ],
  ]);
  expect(readEngineWarnings(engine.reports)).toStrictEqual([
    { code: FormWarningCode.Misfit, path: '/n' },
  ]);
  expect(engine.root.find('/n')?.isMisfit).toBe(false);
  const history: StrategyHistory = {
    name: 'transient misfit',
    schema,
    data,
    operations: [batch],
    boundaries: 4,
  };
  expect(compareStrategyHistory(history).differences).toStrictEqual([]);
});

it('reads a null numeric array position as an empty item with misfit off', () => {
  const schema = { type: 'array', items: { type: 'number' } };
  const data = [null];
  const load = { kind: 'load', value: data } as const;
  const engine = createEngine({ name: 'empty item', schema, data });
  expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
    threw: false,
  });
  expect(engine.root.find('/0')?.isMisfit).toBe(false);
  expect(
    step(schema, undefined, load).readings.get('/0')?.isMisfit,
  ).toBeUndefined();
  const spies = spySettlement();
  try {
    expect(
      runForm({ name: 'empty item', schema, data }, spies).differences,
    ).toStrictEqual([]);
  } finally {
    spies.restore();
  }
});

it('compares a detached warning and checks its engine address', () => {
  const schema = { type: 'array', items: { type: 'number' } };
  const data = [1];
  const load = { kind: 'load', value: data } as const;
  const remove = { kind: 'remove', path: '', index: 0 } as const;
  const engine = createEngine({ name: 'detached warning', schema, data });
  expect(runBoundary(engine, load, true, undefined).exit).toStrictEqual({
    threw: false,
  });
  const held = engine.root.find('/0');
  if (!held || !isArrayNode(engine.root)) throw Error('Missing numeric item');

  const initial = step(schema, undefined, load);
  const instance = initial.readings.get('/0')?.instance;
  if (instance === undefined) throw Error('Missing reference lifetime');
  expect(runBoundary(engine, remove, false, undefined).exit).toStrictEqual({
    threw: false,
  });
  const prior = step(schema, initial.state, remove);
  const write = { kind: 'setHeld', instance, value: 2 } as const;
  const written = step(schema, prior.state, write);
  held.setValue(2);
  expect(
    engine.reports.map(({ code, path }) => ({ code, path })),
  ).toStrictEqual([{ code: FormWarningCode.DetachedNodeWrite, path: '/0' }]);
  expect(readEngineWarnings(engine.reports)).toStrictEqual(
    readReferenceWarnings(prior.state, written, write),
  );
  expect(engine.root.outputValue).toStrictEqual([]);
});

it('rejects an unclassified warning kind at the comparison boundary', () => {
  expect(() =>
    readEngineWarnings([
      {
        level: 'warning',
        code: FormWarningCode.FieldInputTestInvalid,
        message: 'Unclassified test input',
      },
    ]),
  ).toThrow('Unclassified engine warning');
});
