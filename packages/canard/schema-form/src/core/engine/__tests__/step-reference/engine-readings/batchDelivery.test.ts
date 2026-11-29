import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

it('reads the last commit before queued value writes are flushed', () => {
  const { root } = startSceneRun(
    { schema: { type: 'object', properties: { a: { type: 'number' } } } },
    { a: 0 },
  );
  root.batch(() => {
    root.find('/a')?.setValue(1);
    expect(root.find('/a')?.value).toBe(0);
  });
  expect(root.find('/a')?.value).toBe(1);
});

it('composes writes to a handler source before settling a batch', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: {
              injectTo: (value: unknown) => ({
                '../b': value === 1 ? 7 : undefined,
              }),
            },
          },
          b: { type: 'number' },
        },
      },
    },
    { a: 0, b: 0 },
  );
  root.batch(() => {
    root.find('/a')?.setValue(1);
    root.find('/a')?.setValue(0);
  });
  expect(root.outputValue).toEqual({ a: 0, b: 0 });
});

it('arranges a pushed item immediately but queues writes into that item', () => {
  const { root } = startSceneRun(
    { schema: { type: 'array', items: { type: 'number' } } },
    [0],
  );
  if (!isArrayNode(root)) throw new Error('expected an array');
  root.batch(() => {
    root.push(1);
    expect(root.find('/1')?.value).toBe(1);
    root.find('/1')?.setValue(2);
    expect(root.find('/1')?.value).toBe(1);
  });
  expect(root.outputValue).toEqual([0, 2]);
});
