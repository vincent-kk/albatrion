import { expect, it } from 'vitest';

import { play } from './play';

it.each([true, false])(
  'drops an equal reaction write before the defaulted field exits: %s',
  (emitEqual) => {
    const result = play(
      {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          value: {
            type: 'string',
            default: 'filled',
            controls: {
              active: '../open === true',
              injectTo: (value: unknown) =>
                value === 'filled'
                  ? {
                      '/open': false,
                      ...(emitEqual ? { '/value': value } : {}),
                    }
                  : undefined,
            },
          },
        },
      },
      { open: false },
      { path: '/open', value: true },
    );
    expect(result.readings.get('')?.output).toEqual({ open: false });
    expect(result.readings.get('/value')).toMatchObject({
      isLive: false,
      keptSource: undefined,
    });
  },
);

it('does not mark an empty default that equals the computed container output', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        box: { type: 'object', default: {}, options: { omitEmpty: false } },
      },
    },
    {},
  );
  expect(result.readings.get('/box')).toMatchObject({
    output: {},
    keptSource: undefined,
  });
  expect(result.state.memory.marks.size).toBe(0);
});
