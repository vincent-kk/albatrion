import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import { trimmedWatchSchema } from '../trimmedWatchSchema';

it.each([
  { watch: ['../watched'], after: 'source' },
  { watch: '../watched', after: 'manual' },
])(
  'a watch $watch refreshes a derived rule only when authored as an array',
  ({ watch, after }) => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        watched: { type: 'number' },
        value: { type: 'string', controls: { derived: '../source', watch } },
      },
    });
    root.setValue({ source: 'source', watched: 1 });
    root.find('/value')?.setValue('manual');
    expect(root.find('/value')?.value).toBe('manual');
    root.find('/watched')?.setValue(2);
    expect(root.find('/value')?.value).toBe(after);
  },
);

it('does not refresh a formula when its watched array position stays outside the output', () => {
  const { root } = makeFieldNodeTree(trimmedWatchSchema);
  root.setValue({ source: 'source', list: ['first'] });
  root.find('/value')?.setValue('manual');
  root.find('/list')?.setValue(['first', null]);
  expect(root.find('/list/1')?.outputValue).toBeUndefined();
  expect(root.outputValue).toEqual({
    source: 'source',
    list: ['first'],
    value: 'manual',
  });
});
