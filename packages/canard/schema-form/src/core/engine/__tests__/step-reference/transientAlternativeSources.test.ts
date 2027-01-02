import { expect, it } from 'vitest';

import { transientAlternatives } from './fixtures/transientAlternatives';
import { play } from './play';
import { step } from './step';

it.each(transientAlternatives)(
  'reads what was written meanwhile by the type that applies again for $name',
  ({ schema, container, initial, intermediate, reopened: shown }) => {
    const closed = play(schema, initial, { path: '/numeric', value: false });
    const cycled = step(schema, closed.state, { path: '/phase', value: 1 });
    expect(cycled.error).toBeUndefined();
    expect(cycled.failures).toBeUndefined();
    expect(cycled.readings.get('')?.output).toEqual(intermediate);
    expect(cycled.calls.map(({ value }) => value)).toEqual([1, 2, 3]);

    const reopened = step(schema, cycled.state, {
      path: '/numeric',
      value: true,
    });
    expect(reopened.calls).toEqual([]);
    expect(reopened.readings.get(container)?.output).toEqual(shown);
    expect(reopened.readings.get(container + '/0')?.value).toBe(shown?.[0]);
  },
);

it('reads a caller write to an intermediate item kind by the kind that a later input selects', () => {
  const { schema } = transientAlternatives[0];
  const closed = play(
    schema,
    { numeric: true, list: [4], phase: 0 },
    { path: '/numeric', value: false },
  );
  const cycled = step(schema, closed.state, {
    path: '',
    value: { list: [5], numeric: true, phase: 1 },
    merge: true,
  });
  expect(cycled.error).toBeUndefined();
  expect(cycled.calls.map(({ value }) => value)).toEqual([1, 2, 3]);

  const reopened = step(schema, cycled.state, { path: '/numeric', value: true });
  // The reference lets a handler write into a row that the same input gave; the engine and the model keep the 5 of the caller.
  expect(reopened.readings.get('/list')?.output).toEqual([7]);
});
