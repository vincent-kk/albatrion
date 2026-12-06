import { isDeepStrictEqual } from 'node:util';

import { encodeReplayData } from '../encodeReplayData';
import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';

type Replay = ReturnType<typeof runDefaultReplay>;

/**
 * Reload the settled data without an operation history and compare public values.
 * @param run - Bundle that performs the fresh load
 * @param scene - Scene supplying schema, validator and caller context
 * @param replay - Replay that produced the value to reload
 * @param step - Number of operations included in the value, with zero denoting mount
 * @param paths - Node holders whose public values and flags are relevant
 * @returns Incremental and fresh root and node observations plus their equality
 */
export function readFreshReplayComparison(
  run: typeof runDefaultReplay, scene: ReplayScene, replay: Replay, step: number, paths = scene.nodeObservationPaths,
) {
  const context = scene.operations?.slice(0, step).reverse().find((operation) => operation.kind === 'context');
  const fresh = run({
    ...scene, context: context?.value ?? scene.context,
    value: replay.outputs[step], mount: undefined, operations: [], nodeObservationPaths: paths,
  });
  const observations = (result: Replay, index: number) => ({
    output: encodeReplayData(result.outputs[index]),
    nodes: paths && Object.fromEntries(paths.map((path) => [path, result.nodeFlags?.[index]?.[path]])),
  });
  const incremental = observations(replay, step);
  const reloaded = observations(fresh, 0);
  return { step, incremental, reloaded, equal: isDeepStrictEqual(incremental, reloaded) };
}
