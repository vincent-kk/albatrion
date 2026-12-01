import { expect, it } from 'vitest';

import { generateRejectedSourceForm } from './fixtures/generateRejectedSourceForm';
import { play } from './play';
import { step } from './step';

it.each([0, 1, 2, 3])('settles rejected sources for seed %i', (seed) => {
  const {
    schema,
    data,
    operations,
    saved,
    reopen,
    selectedDefault,
    unionDefault,
  } = generateRejectedSourceForm(seed);
  const [reject, reload, narrow, batch, widen] = operations;
  const loaded = play(schema, data);
  const rejected = step(schema, loaded.state, reject);
  const reloaded = step(schema, rejected.state, reload);
  const narrowed = step(schema, reloaded.state, narrow);
  const reopened = step(schema, narrowed.state, batch);
  const [close, open] = reopen;
  const hidden = step(schema, narrowed.state, close);
  const shown = step(schema, hidden.state, open);
  const widened = step(schema, reopened.state, widen);
  for (const result of [
    loaded,
    rejected,
    reloaded,
    narrowed,
    reopened,
    hidden,
    shown,
    widened,
  ]) {
    expect(result.error).toBeUndefined();
  }

  expect(loaded.state.loadSnapshot).toEqual(data);
  expect(loaded.readings.get('/box/keep')?.keptSource).toBe(
    data.box === null ? 8 : '2',
  );
  expect(loaded.readings.get('')?.output).toEqual({
    ...saved,
    n: selectedDefault,
  });
  expect(rejected.readings.get('/n')).toMatchObject({
    value: undefined,
    keptSource: 'bad',
  });
  expect(rejected.readings.get('')?.output).toEqual(saved);
  expect(reloaded.readings.get('')?.output).toEqual({
    ...saved,
    n: selectedDefault,
  });
  expect(narrowed.readings.get('/p')).toMatchObject({
    types: ['number'],
    value: undefined,
    keptSource: 'word',
  });
  expect(hidden.readings.get('/p')).toMatchObject({
    isLive: false,
    output: undefined,
    keptSource: 'word',
  });
  expect(reopened.readings).toEqual(shown.readings);
  expect(widened.readings.get('/p')).toMatchObject({
    value: unionDefault,
    keptSource: unionDefault,
  });
});
