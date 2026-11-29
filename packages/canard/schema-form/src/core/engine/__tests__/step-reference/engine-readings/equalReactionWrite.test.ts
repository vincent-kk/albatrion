import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

it.each([
  { emitEqual: true, kept: ['filled'] },
  { emitEqual: false, kept: [] },
])(
  'retains an intermediate fill on exit when its reaction writes the equal value: $emitEqual',
  ({ emitEqual, kept }) => {
    const { root } = makeFieldNodeTree({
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
                ? { '/open': false, ...(emitEqual ? { '/value': value } : {}) }
                : undefined,
          },
        },
      },
    });
    root.setValue({ open: false });
    root.find('/open')?.setValue(true);
    expect(root.outputValue).toEqual({ open: false });
    expect(root.find('/value')).toBeNull();
    expect(
      root.inactiveValues
        .filter(({ path }) => path === '/value')
        .map(({ value }) => value),
    ).toEqual(kept);
  },
);
