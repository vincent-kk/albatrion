import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it('solves the sibling and recursive property after the supplied layout grows', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      next: { $ref: '#', controls: { derived: 'undefined' } },
      watched: { type: 'number', controls: { derived: '42' } },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { next: {} },
  });
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({
    next: { watched: 42 },
    watched: 42,
  });

  const written = step(schema, loaded.state, {
    path: '',
    value: { next: { next: {} } },
  });
  expect(written.error).toBeUndefined();
  expect(written.readings.get('')?.output).toEqual({
    next: { next: { watched: 42 }, watched: 42 },
    watched: 42,
  });
});
