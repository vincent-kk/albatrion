import { expect, it, vi } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';

it('does not invoke a resolver for a latent load or for a position that moves', () => {
  const resolve = vi.fn(() => 'inactive');
  const object = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          hidden: {
            type: 'string',
            controls: { active: '../on === true', inactiveValue: resolve },
          },
        },
      },
    },
    { on: false, hidden: 'held' },
  );
  expect(object.root.find('/hidden')).toBeNull();
  expect(resolve).not.toHaveBeenCalled();
  const { root } = startSceneRun(
    { schema: { type: 'array', items: { type: 'string' } } },
    ['remove', 'move'],
  );
  if (!isArrayNode(root)) throw new Error('expected array');
  const moved = root.find('/1');
  if (!moved) throw new Error('expected moved item');
  moved.onInactive(resolve);
  root.remove(0);
  expect(root.find('/0')).toBe(moved);
  expect(resolve).not.toHaveBeenCalled();
});

it('retains the resolver value and refuses a write from the resolver', () => {
  const { root, reports } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          old: { type: 'string', controls: { active: '../on === true' } },
          stable: { type: 'string' },
        },
      },
    },
    { on: true, old: 'before', stable: 'kept' },
  );
  const old = root.find('/old');
  if (!old) throw new Error('expected live field');
  const listener = vi.fn((value: unknown) => {
    root.find('/stable')?.setValue('refused');
    return String(value) + ' after';
  });
  old.onInactive(listener);
  root.find('/on')?.setValue(false);
  expect(listener).toHaveBeenCalledOnce();
  expect(root.inactiveValues).toEqual([
    { path: '/old', value: 'before after' },
  ]);
  expect(root.outputValue).toEqual({ on: false, stable: 'kept' });
  expect(reports.map(({ code }) => code)).toEqual([
    FormWarningCode.WriteInInactiveResolver,
  ]);
});

it('fills a new empty item and stores null when an existing leaf item is cleared', () => {
  const schema = {
    type: 'array',
    items: { type: 'string', default: 'default' },
  } as const;
  const { root } = startSceneRun({ schema }, ['kept']);
  if (!isArrayNode(root)) throw new Error('expected array');
  root.push();
  expect(root.value).toEqual(['kept', 'default']);
  root.find('/0')?.setValue(undefined);
  expect(root.value).toEqual([null, 'default']);
  expect(root.find('/0')?.source).toBeNull();
  expect(root.find('/0')?.value).toBeUndefined();
  expect(root.find('/0')?.outputValue).toBeNull();
  const reloaded = startSceneRun({ schema }, root.outputValue).root;
  expect(reloaded.value).toEqual(['default', 'default']);
  expect(reloaded.find('/0')?.source).toBe('default');
  expect(reloaded.find('/0')?.value).toBe('default');
});
