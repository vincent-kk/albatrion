import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

it('takes the reset snapshot from retained slots, explicit pushes, and empty whole-write growth', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          list: { type: 'array', items: { type: 'string' } },
          other: { type: 'string' },
        },
      },
    },
    { list: ['a', 'b'], other: 'initial' },
  );
  const list = root.find('/list');
  const other = root.find('/other');
  if (!isArrayNode(list) || !other) throw new Error('expected the base fields');
  list.remove(0);
  list.push('c');
  list.setValue(['x', 'y', 'z']);
  other.setValue('edited');
  list.find('./1')?.resetSubtree();
  expect(list.value).toEqual(['x', 'c', 'z']);
  list.resetSubtree();
  expect(root.outputValue).toEqual({ list: ['b', 'c', null], other: 'edited' });
  root.resetSubtree();
  expect(root.outputValue).toEqual({
    list: ['b', 'c', null],
    other: 'initial',
  });
});

it('runs reactions outside a reset scope for the restored values', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          source: {
            type: 'number',
            controls: { injectTo: (value: unknown) => ({ '../audit': value }) },
          },
          audit: { type: 'number' },
        },
      },
    },
    { source: 1, audit: 0 },
  );
  const source = root.find('/source');
  if (!source) throw new Error('expected source');
  source.setValue(2);
  expect(root.outputValue).toEqual({ source: 2, audit: 2 });
  source.resetSubtree();
  expect(root.outputValue).toEqual({ source: 1, audit: 1 });
});
