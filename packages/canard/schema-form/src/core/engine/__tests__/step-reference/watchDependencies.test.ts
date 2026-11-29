import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it.each([
  { watch: ['../watched'], after: 'source' },
  { watch: '../watched', after: 'manual' },
])(
  'adds array watch $watch to the static dependency tuple',
  ({ watch, after }) => {
    const schema = {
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
