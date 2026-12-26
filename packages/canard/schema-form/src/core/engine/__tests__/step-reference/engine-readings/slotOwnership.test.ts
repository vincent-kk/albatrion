import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { SetValueOption, isArrayNode } from '@/schema-form/core/surface';

import { branch } from './fixtures/strategy/strategySchemas';
import { strategySwitchSchema } from './fixtures/strategy/strategySwitchSchema';

it('preserves ordered terminal keys and sparse positions through close and merge', () => {
  const sparse = [1, 2, 3];
  delete sparse[1];

  const { root } = startSceneRun(
    { schema: strategySwitchSchema(branch) },
    { close: false, p: { z: sparse, x: 2, a: 4 } },
  );
  const host = root.find('/p');
  const close = root.find('/close');
  if (!host || !close) throw new Error('Expected mounted fields');

  expect(host.extras).toEqual({ z: sparse, a: 4 });
  close.setValue(true);
  expect(host.strategy).toBe('terminal');
  expect(host.extras).toBeUndefined();
  expect(Object.keys(host.source ?? {})).toEqual(['x', 'z', 'a']);
  expect(1 in (Reflect.get(host.source ?? {}, 'z') ?? [])).toBe(false);

  host.setValue({ z: undefined }, SetValueOption.Merge);
  host.setValue({ z: sparse }, SetValueOption.Merge);
  expect(Object.keys(host.source ?? {})).toEqual(['x', 'a', 'z']);
  expect(1 in (Reflect.get(host.source ?? {}, 'z') ?? [])).toBe(false);
});

it.each([true, false])(
  'resets an array after switching from terminal=%s',
  (initialTerminal) => {
    const { root } = startSceneRun(
      {
        schema: strategySwitchSchema({
          type: 'array',
          items: { type: 'number' },
        }),
      },
      { close: initialTerminal, p: [1, 2] },
    );
    const host = root.find('/p');
    const close = root.find('/close');
    if (!isArrayNode(host) || !close)
      throw new Error('Expected mounted fields');

    close.setValue(!initialTerminal);
    expect(host.strategy).toBe(initialTerminal ? 'branch' : 'terminal');
    expect(host.insert(0, 3)).toBe(3);
    expect(host.value).toEqual([3, 1, 2]);
    host.resetSubtree();
    expect(host.value).toEqual([1, 2]);
  },
);
