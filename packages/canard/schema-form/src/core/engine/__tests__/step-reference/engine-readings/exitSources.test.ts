import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

it('fills a new empty item and leaves a vacancy when an existing leaf item is cleared', () => {
  const schema = {
    type: 'array',
    items: { type: 'string', default: 'default' },
  } as const;
  const { root } = startSceneRun({ schema }, ['kept']);
  if (!isArrayNode(root)) throw new Error('expected array');
  root.push();
  expect(root.value).toEqual(['kept', 'default']);
  root.find('/0')?.setValue(undefined);
  expect(root.value).toEqual([undefined, 'default']);
  expect(root.find('/0')).not.toBeNull();
  expect(root.find('/0')?.source).toBeUndefined();
  expect(root.find('/0')?.value).toBeUndefined();
  expect(root.find('/0')?.outputValue).toBeUndefined();
  const reloaded = startSceneRun({ schema }, root.outputValue).root;
  expect(reloaded.value).toEqual(['default', 'default']);
  expect(reloaded.find('/0')?.source).toBe('default');
  expect(reloaded.find('/0')?.value).toBe('default');
});
