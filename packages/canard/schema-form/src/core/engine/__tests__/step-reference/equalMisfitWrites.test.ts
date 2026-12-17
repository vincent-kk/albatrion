import { expect, it, vi } from 'vitest';

import { equalMisfitWriteCases } from './equalMisfitWriteCases';
import { play } from './play';
import { step } from './step';

it.each(
  equalMisfitWriteCases.map((scenario) => [scenario.title, scenario] as const),
)('%s', (_title, { schema, load, writes, path, source, misfit }) => {
  const result = play(schema, load, ...writes);
  expect(result.error).toBeUndefined();
  expect(result.failures).toBeUndefined();
  const reading = result.readings.get(path);
  expect(reading?.isLive).toBe(true);
  expect(reading?.keptSource).toEqual(source);
  expect(reading?.isMisfit === true).toBe(misfit);
});

it('stops after a handler returns the same rejected source as its own write', () => {
  const injectTo = vi.fn(() => ({ '': 'x' }));
  const schema = {
    type: 'number',
    controls: { injectTo },
  };
  const loaded = play(schema, 'x');
  expect(loaded.error).toBeUndefined();
  expect(loaded.calls).toHaveLength(1);
  expect(loaded.readings.get('')).toMatchObject({
    keptSource: 'x',
    isMisfit: true,
  });

  const again = step(schema, loaded.state, { path: '', value: 'x' });
  expect(again.error).toBeUndefined();
  expect(again.calls).toEqual([]);
  expect(again.readings.get('')).toMatchObject({
    keptSource: 'x',
    isMisfit: true,
  });
  expect(injectTo).toHaveBeenCalledTimes(1);
});

it('retains an inactive property through its absent output and a detached write', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      n: { type: 'number', controls: { active: '../open === true' } },
    },
  };
  const loaded = play(schema, { open: true, n: 'x' });
  const instance = loaded.readings.get('/n')!.instance;
  const closed = step(schema, loaded.state, { path: '/open', value: false });
  expect(closed.readings.get('/n')).toMatchObject({
    isLive: false,
    keptSource: 'x',
  });
  const echoed = step(schema, closed.state, { path: '/n', value: undefined });
  expect(echoed.readings.get('/n')?.keptSource).toBe('x');
  const refused = step(schema, echoed.state, {
    kind: 'setHeld',
    instance,
    value: 5,
  });
  expect(refused.warnings).toEqual(['detached-write']);
  const reopened = step(schema, refused.state, { path: '/open', value: true });
  expect(reopened.readings.get('/n')).toMatchObject({
    isLive: true,
    keptSource: 'x',
    isMisfit: true,
  });
});
