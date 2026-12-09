import { expect, it } from 'vitest';

import { classifyReload } from './claims/classifyReload';
import { compileSchema } from './compileSchema';
import { play } from './play';
import { step } from './step';
import type { TraceEvent } from './traceTypes';

it('a refilled controller hides a value without replacing its saved source', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'boolean', default: true },
      b: { type: 'number', controls: { active: '../a !== true' } },
    },
  };
  const saved = play(
    schema,
    { a: false, b: 7 },
    { path: '/a', value: undefined },
  );
  expect(saved.readings.get('')?.output).toEqual({ b: 7 });
  const trace: TraceEvent[] = [];
  const reloaded = step(
    schema,
    undefined,
    { kind: 'load', value: { b: 7 } },
    {},
    0,
    (event) => trace.push(event),
  );
  expect(reloaded.readings.get('')?.output).toEqual({ a: true });
  expect(reloaded.readings.get('/b')).toMatchObject({
    isLive: false,
    output: undefined,
    keptSource: 7,
  });
  const evidence = classifyReload(
    schema,
    compileSchema(schema),
    saved,
    reloaded,
    trace,
  );
  expect(evidence.source).toEqual([]);
  expect(evidence.fresh).toContainEqual({
    path: '/b',
    original: 7,
    replayed: undefined,
    causes: ['projection fed by a fill'],
  });
});

it('reloading the saved array preserves its length against an appearing handler', () => {
  const schema = {
    type: 'object',
    properties: {
      t: {
        type: 'number',
        controls: { injectTo: 'v => ({ "../rows": [1, 2] })' },
      },
      rows: { type: 'array', items: { type: 'number' } },
    },
  };
  const saved = play(
    schema,
    { t: 1, rows: [1, 2] },
    { kind: 'remove', path: '/rows', index: 1 },
  );
  const output = saved.readings.get('')?.output;
  expect(output).toEqual({ t: 1, rows: [1] });
  const trace: TraceEvent[] = [];
  const fresh = step(
    schema,
    undefined,
    { kind: 'load', value: output },
    {},
    0,
    (event) => trace.push(event),
  );
  expect(fresh.readings.get('')?.output).toEqual({ t: 1, rows: [1] });
  expect(fresh.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/t', 1],
  ]);
  expect(
    classifyReload(schema, compileSchema(schema), saved, fresh, trace),
  ).toEqual({
    eligibleC9: true,
    source: [],
    fresh: [],
  });
});
