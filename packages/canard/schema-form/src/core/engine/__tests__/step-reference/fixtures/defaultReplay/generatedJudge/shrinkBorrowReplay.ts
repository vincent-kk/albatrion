import type { ReplayScene } from '../types';
import { smallerReplayData } from './shrinkBorrowReplay/smallerReplayData';
import { fewerReplayFields } from './shrinkBorrowReplay/fewerReplayFields';

/**
 * Reduce operations, schema fields and values while the same replay failure holds.
 * @param initial - Known failing scene
 * @param stillFails - Predicate that recognizes the original failing observation
 * @param maxTrials - Maximum replays spent on this witness
 * @returns A witness reduced by deterministic simplification while its failure is preserved
 */
export function shrinkBorrowReplay(
  initial: ReplayScene,
  stillFails: (scene: ReplayScene) => boolean,
  maxTrials = Number.POSITIVE_INFINITY,
): ReplayScene {
  // Census metadata belongs to the original generator, not to a pasted replay fixture.
  const { features: _features, occurrences: _occurrences, placements: _placements,
    exercisedOccurrences: _exercisedOccurrences, ...authored } =
    initial as ReplayScene & { features?: unknown; occurrences?: unknown; placements?: unknown; exercisedOccurrences?: unknown };
  let scene = authored;
  let trials = 0;
  let reduced = true;
  while (reduced) {
    reduced = false;
    for (const candidate of fewerOperations(scene)) {
      if (trials++ >= maxTrials) return scene;
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
    if (reduced) continue;
    for (const schema of fewerReplayFields(scene.schema)) {
      const candidate = { ...scene, schema };
      if (trials++ >= maxTrials) return scene;
      if (!stillFails(candidate)) continue;
      scene = candidate;
      reduced = true;
      break;
    }
    if (reduced) continue;
    for (const candidate of smallerReplayData(scene)) {
      if (trials++ >= maxTrials) return scene;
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
