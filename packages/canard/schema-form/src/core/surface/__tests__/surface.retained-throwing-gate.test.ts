import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

it('keeps the source when a throwing gate closes the field', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      tick: { type: 'number' },
      value: {
        type: 'string',
        controls: {
          active:
            '#/tick !== 1 ? true : (() => { throw new Error("gate failure") })()',
        },
      },
    },
  });
  root.setValue({ tick: 0, value: 'preserved' });
  const old = root.find('/value')!;
  expect(() => root.find('/tick')!.setValue(1)).toThrow();
  expect(root.find('/value')).toBeNull();
  expect(root.inactiveValues).toEqual([{ path: '/value', value: 'preserved' }]);
  root.find('/tick')!.setValue(2);
  expect(root.find('/value')!.value).toBe('preserved');
  expect(root.find('/value')).not.toBe(old);
});
