import { expect, it } from 'vitest';

import { play } from './play';

it.each([true, false])(
  'drops an equal reaction write before the defaulted field exits: %s',
  (emitEqual) => {
    const result = play(
      {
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
