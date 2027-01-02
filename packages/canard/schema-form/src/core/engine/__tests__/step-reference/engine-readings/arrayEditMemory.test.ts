import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

it('retains derived overrides and does not repeat a default after item moves', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            x: { type: 'number' },
            d: { type: 'number', controls: { derived: '../x * 2' } },
            label: { type: 'string', default: 'default' },
          },
        },
      },
    },
    [{ x: 1 }, { x: 2 }],
  );
  if (!isArrayNode(root)) throw new Error('expected array');
  const moved = root.find('/1');
  if (!moved) throw new Error('expected moved item');
  expect(moved.find('./label')?.source).toBe('default');
  moved.find('./d')?.setValue(99);
  moved.find('./label')?.setValue(undefined);
  root.remove(0);
  expect(root.find('/0')).toBe(moved);
  expect(moved.value).toEqual({ x: 2, d: 99 });
  root.insert(0, { x: 5 });
  expect(root.find('/1')).toBe(moved);
  expect(moved.value).toEqual({ x: 2, d: 99 });
  root.find('/0')?.resetSubtree();
  expect(root.find('/0')?.value).toEqual({ x: 5, d: 10, label: 'default' });
});
