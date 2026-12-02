import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import { trimmedWatchSchema } from './trimmedWatchSchema';

it.each([
  { watch: ['../watched'], after: 'source' },
  { watch: '../watched', after: 'manual' },
])(
  'adds array watch $watch to the static dependency tuple',
  ({ watch, after }) => {
    const schema = {
      type: 'object',
      properties: {
        source: { type: 'string' },
        watched: { type: 'number' },
        value: { type: 'string', controls: { derived: '../source' } },
      },
      allOf: [
        {
          controls: { active: false },
          properties: { value: { controls: { watch } } },
        },
      ],
    };
    const manual = play(
      schema,
      { source: 'source', watched: 1 },
      { path: '/value', value: 'manual' },
    );
    expect(manual.readings.get('/value')?.output).toBe('manual');
    const result = step(schema, manual.state, { path: '/watched', value: 2 });
    expect(result.readings.get('/value')?.output).toBe(after);
  },
);

it('retains the held formula when an added array position is trimmed from its watch', () => {
  const result = play(
    trimmedWatchSchema,
    { source: 'source', list: ['first'] },
    { path: '/value', value: 'manual' },
    { path: '/list', value: ['first', null] },
  );
  expect(result.readings.get('/list/1')?.output).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    source: 'source',
    list: ['first'],
    value: 'manual',
  });
});
