import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it('resets a virtual group from the member snapshots', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        options: { virtual: { group: { fields: ['a', 'b'] } } },
        properties: {
          a: { type: 'number' },
          b: { type: 'number' },
          outside: { type: 'number' },
        },
      },
    },
    { a: 1, b: 3, outside: 0 },
  );
  const group = root.find('/group');
  if (!group) throw new Error('expected virtual group');
  group.setValue([4, 5]);
  expect(group.value).toEqual([4, 5]);
  root.find('/outside')?.setValue(9);
  group.resetSubtree();
  expect(group.value).toEqual([1, 3]);
  expect(root.outputValue).toEqual({ a: 1, b: 3, outside: 9 });
});
