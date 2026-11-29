import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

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
