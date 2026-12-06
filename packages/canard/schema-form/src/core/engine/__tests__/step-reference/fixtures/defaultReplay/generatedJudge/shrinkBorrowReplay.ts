import type { ReplayScene } from '../types';
import { smallerReplayData } from './shrinkBorrowReplay/smallerReplayData';
import { fewerReplayFields } from './shrinkBorrowReplay/fewerReplayFields';

/**
 * Reduce operations, schema fields and values while the same replay failure holds.
 * @param initial - Known failing scene
 * @param stillFails - Predicate that recognizes the original failing observation
 * @returns The first local minimum under the deterministic simplification order
 */
export function shrinkBorrowReplay(
  initial: ReplayScene,
  stillFails: (scene: ReplayScene) => boolean,
): ReplayScene {
  let scene = initial;
  let reduced = true;
  while (reduced) {
    reduced = false;
    for (const candidate of fewerOperations(scene)) {
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
    if (reduced) continue;
    for (const schema of fewerReplayFields(scene.schema)) {
      const candidate = { ...scene, schema };
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
    if (reduced) continue;
    for (const candidate of smallerReplayData(scene)) {
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
  }
  return scene;
}

/** @param scene - The current witness. @returns Scenes with each contiguous operation range removed. */
function* fewerOperations(scene: ReplayScene): Iterable<ReplayScene> {
  const operations = scene.operations ?? [];
  for (let width = operations.length; width >= 1; width = Math.floor(width / 2))
    for (let start = 0; start + width <= operations.length; start += width)
      yield { ...scene, operations: [...operations.slice(0, start), ...operations.slice(start + width)] };
}
