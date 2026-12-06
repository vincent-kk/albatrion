import { isDeepStrictEqual } from 'node:util';

import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { artifactFolder } from './artifactFolder';
import { readGeneratedFailureSignature } from './readGeneratedFailureSignature';
import { readGeneratedReplayChecks } from './readGeneratedReplayChecks';
import { type GeneratedReplayDifference, readGeneratedReplayDifferences } from './readGeneratedReplayDifferences';
import { saveGeneratedFailure } from './saveGeneratedFailure';
import { shrinkBorrowReplay } from './shrinkBorrowReplay';

/** Both replay results whose comparison a generated witness preserves. */
interface ReplayArms {
  readonly actual: ReturnType<typeof runDefaultReplay>;
  readonly expected: ReturnType<typeof runDefaultReplay>;
}

/**
 * Compare a replay and reduce a failing one while its first channel still fails.
 * @param name - Seed and replay order used in the failure artifact
 * @param scene - Authored generated scene
 * @param compare - Runs the replay oracles and returns both results
 * @param known - Every affected channel, path and exact pair of operands of an unresolved difference
 * @returns Nothing on equality or an exact known difference; throws with a replay for any change
 */
export function judgeGeneratedScene(
  name: string, scene: ReplayScene, compare: (scene: ReplayScene) => ReplayArms,
  known: readonly GeneratedReplayDifference[] = [],
): void {
  const read = (candidate: ReplayScene) => readGeneratedReplayChecks(() => { compare(candidate); });
  const original = read(scene);
  const observed = readGeneratedReplayDifferences(original);
  if (isDeepStrictEqual(observed, known)) return;

  const signature = original.length && readGeneratedFailureSignature(original[0]);
  const reduced = signature ? shrinkBorrowReplay(scene, (candidate) => {
    try {
      const matches = (failure: (typeof original)[number]) => readGeneratedFailureSignature(failure) === signature;
      return readGeneratedReplayChecks(() => { compare(candidate); }, matches).some(matches);
    } catch {
      // Removing a field can make an operation's target unreachable.
      return false;
    }
  }) : scene;

  let arms!: ReplayArms;
  const differences = readGeneratedReplayChecks(() => { arms = compare(reduced); });
  throw saveGeneratedFailure(name, reduced, readGeneratedReplayDifferences(differences), observed, arms, artifactFolder);
}
