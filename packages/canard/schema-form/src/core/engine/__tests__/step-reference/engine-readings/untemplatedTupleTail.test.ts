import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

it('moves an opaque tail value into a newly instantiated fixed position on removal', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'string' }],
        items: false,
      },
    },
    ['a', 'b', 'c', 'd'],
  );
  if (!isArrayNode(root)) throw new Error('expected array');
  const first = root.find('/0');
  const second = root.find('/1');
  expect(first?.value).toBe('a');
  expect(second?.value).toBe('b');
  expect(root.find('/2')).toBeNull();
  expect(root.extras).toEqual(['c', 'd']);
  expect(root.remove(0)).toBe('a');
  const promoted = root.find('/1');
  expect(promoted?.value).toBe('c');
  expect(promoted).not.toBe(first);
  expect(promoted).not.toBe(second);
  expect(root.find('/0')?.value).toBe('b');
  expect(root.find('/2')).toBeNull();
  expect(root.extras).toEqual(['d']);
  expect(root.outputValue).toEqual(['b', 'c', 'd']);
});

it('pushes and pops opaque values beyond a tuple prefix without creating nodes', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'array',
        prefixItems: [{ type: 'string' }],
        items: false,
      },
    },
    ['a', 'b', 'c'],
  );
  if (!isArrayNode(root)) throw new Error('expected array');
  const first = root.find('/0');
  expect(root.push('d')).toBe(4);
  expect(root.find('/1')).toBeNull();
  expect(root.find('/3')).toBeNull();
  expect(root.extras).toEqual(['b', 'c', 'd']);
  expect(root.outputValue).toEqual(['a', 'b', 'c', 'd']);
  expect(root.pop()).toBe('d');
  expect(root.find('/0')).toBe(first);
  expect(root.extras).toEqual(['b', 'c']);
  expect(root.outputValue).toEqual(['a', 'b', 'c']);
});
