import { expect } from 'vitest';

import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { readFreshReplayComparison } from './readFreshReplayComparison';

/**
 * Re-mount the value just published after each opaque tuple-tail edit.
 * @param scene - Replay whose flag-observation paths include the tuple's dependent node
 * @param run - Current bundle, with the same authored semantics on a fresh load
 * @param replay - Incremental trace supplying the value and the public flags
 * @returns Nothing; asserts each tuple-dependent public reading against its fresh reading
 */
export function compareGeneratedTupleReload(
  scene: ReplayScene, run: typeof runDefaultReplay, replay: ReturnType<typeof runDefaultReplay>,
): void {
  for (const [index, operation] of (scene.operations ?? []).entries()) {
    if (operation.kind !== 'update' && operation.kind !== 'insert' && operation.kind !== 'remove' && operation.kind !== 'move'
      && operation.kind !== 'push' && operation.kind !== 'pop' && operation.kind !== 'clear') continue;
    if (!operation.path.endsWith('/tuple')) continue;
    const path = operation.path.slice(0, -'/tuple'.length) + '/witness';
    if (!scene.nodeObservationPaths?.includes(path)) continue;
    const { incremental, reloaded } = readFreshReplayComparison(run, scene, replay, index + 1, [path]);
    const before = incremental.nodes?.[path];
    const after = reloaded.nodes?.[path];
    for (const key of ['active', 'visible', 'readOnly', 'disabled', 'output'] as const)
      expect.soft(before?.[key], 'fresh load · node holder ' + key + ' · ' + path).toStrictEqual(after?.[key]);
  }
}
