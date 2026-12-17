import { expect, it } from 'vitest';

import { transientAlternatives } from './fixtures/transientAlternatives';
import { play } from './play';
import { step } from './step';

it.each(transientAlternatives)(
  'discards the ended lifetime for $name',
  ({ schema, container, initial, intermediate }) => {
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
    expect(reopened.readings.get(container)?.output).toEqual(container === '/list' ? [null] : undefined);
    expect(reopened.readings.get(container + '/0')?.value).toBeUndefined();
  },
);

it('does not carry a caller write from an intermediate item kind into a later committed replacement', () => {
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
  expect(reopened.readings.get('/list')?.output).toEqual([null]);
});
