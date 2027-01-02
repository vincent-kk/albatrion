import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

it.each(['literal ../open', false, 0, null, { saved: true }])(
  'publishes literal %j and restores it into a new lifetime',
  (value) => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        value: {
          type: ['string', 'number', 'boolean', 'object', 'null'],
          options: { terminal: true },
          controls: { active: '../open' },
        },
      },
    });
    root.setValue({ open: true, value });
    const old = root.find('/value')!;
    root.find('/open')!.setValue(false);
    expect(root.inactiveValues).toEqual([{ path: '/value', value }]);
    expect(root.inactiveValues).toBe(root.inactiveValues);
    expect(old.value).toEqual(value);
    root.find('/open')!.setValue(true);
    expect(root.find('/value')).not.toBe(old);
    expect(root.find('/value')!.value).toEqual(value);
  },
);
