import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it('reports a failed tuple formula at its group and retains each member’s value and key', () => {
  const cause = new Error('failed tuple');
  const schema: Schema = {
    type: 'object',
    properties: {
      src: { type: 'string' },
      a: { type: 'string' },
      b: { type: 'string' },
    },
    options: {
      virtual: {
        group: { fields: ['a', 'b'], controls: { derived: '@.tuple(../src)' } },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { src: 'ok', a: 'left', b: 'right' },
    context: {
      tuple: (value: unknown) => {
        if (value === 'bad') throw cause;
        return ['left', 'right'];
      },
    },
  });
  expect(loaded.failures).toBeUndefined();
  const written = step(schema, loaded.state, { path: '/src', value: 'bad' });
  expect(written.readings.get('')?.output).toEqual({
    src: 'bad',
    a: 'left',
    b: 'right',
  });
  expect(written.state.memory.keys).toEqual(loaded.state.memory.keys);
  expect(written.failures).toEqual([
    expect.objectContaining({
      kind: 'derived',
      path: '/group',
      instance: written.readings.get('/group')?.instance,
      schemaPath: '#/options/virtual/group/controls/derived',
      cause,
    }),
  ]);
});
