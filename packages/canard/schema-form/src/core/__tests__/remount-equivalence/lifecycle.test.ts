import { beforeEach, expect, it } from 'vitest';

import { createLifecycleScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createLifecycleScenes';

import { checkCoreScene } from './helpers/checkCoreScene';

for (const kind of ['derived', 'inject'])
  it(`preserves the saved ${kind} value on fresh mount`, async () => {
    const scene = createLifecycleScenes().find(
      ({ id }) => id === `lifecycle-${kind}`,
    )!;
    expect(await checkCoreScene({ ...scene, masks: [] })).toEqual([]);
  });

beforeEach(({ task }) => {
  Object.assign(task.meta, { project: task.file.projectName });
});
