import { runScene } from '../../corpus/runScene';
import type { CorpusScene } from '../../corpus/types';
import { fullWalkProbe } from '../../fullWalk/fullWalkProbe';

/**
 * Count the calls of flag expressions per operation, with judge W's frozen walk switched off so
 * that only the product calls them. The count is read from the scene's own probe log, never from
 * the engine.
 * @param scene - Scene to run
 * @param readCalls - The number of flag probe calls the scene's log holds so far
 * @returns Calls for the load and for each operation
 */
export async function countFlagCalls(
  scene: CorpusScene,
  readCalls: () => number,
): Promise<number[]> {
  const counts: number[] = [];
  let start = readCalls();
  fullWalkProbe.runsFrozenWalk = false;
  try {
    await runScene(
      scene,
      () => {},
      () => {
        const now = readCalls();
        counts.push(now - start);
        start = now;
      },
    );
  } finally {
    fullWalkProbe.runsFrozenWalk = undefined;
  }
  return counts;
}
