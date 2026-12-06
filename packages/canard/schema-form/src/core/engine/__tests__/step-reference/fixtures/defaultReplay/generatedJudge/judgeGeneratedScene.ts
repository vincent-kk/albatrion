import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { formatBorrowReplayLiteral } from './formatBorrowReplayLiteral';
import { artifactFolder } from './artifactFolder';
import { readGeneratedFailureSignature } from './readGeneratedFailureSignature';
import { readGeneratedReplayChecks } from './readGeneratedReplayChecks';
import { type GeneratedReplayDifference, readGeneratedReplayDifferences } from './readGeneratedReplayDifferences';
import { saveGeneratedFreshLoad } from './saveGeneratedFreshLoad';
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
 * @param freshRun - Current bundle for value checks from a fresh load of the final value
 * @returns Nothing on equality or an exact known difference; throws with a replay for any change
 */
export function judgeGeneratedScene(
  name: string, scene: ReplayScene, compare: (scene: ReplayScene) => ReplayArms,
  known: readonly GeneratedReplayDifference[] = [],
  freshRun?: typeof runDefaultReplay,
): void {
  const read = (candidate: ReplayScene) => readGeneratedReplayChecks(() => { compare(candidate); });
  const original = read(scene);
  if (!original.length && !known.length) return;
  if (known.length && isDeepStrictEqual(readGeneratedReplayDifferences(original), known)) return;
  const observed = readGeneratedReplayDifferences(original, true);
  if (artifactFolder)
    writeFileSync(join(artifactFolder, name + '.first.ts'), 'export const differences = ' + formatBorrowReplayLiteral(observed) + ';\n');

  const signature = original.length && readGeneratedFailureSignature(original[0]);
  const reduced = signature ? shrinkBorrowReplay(scene, (candidate) => {
    try {
      const matches = (failure: (typeof original)[number]) => readGeneratedFailureSignature(failure) === signature;
      return readGeneratedReplayChecks(() => { compare(candidate); }, matches).some(matches);
    } catch {
      // Removing a field can make an operation's target unreachable.
      return false;
    }
  }, 60) : scene;

  let arms!: ReplayArms;
  const differences = readGeneratedReplayChecks(() => { arms = compare(reduced); });
  if (artifactFolder && freshRun) saveGeneratedFreshLoad(artifactFolder, name, freshRun, reduced, arms.actual, arms.expected);
  throw saveGeneratedFailure(name, reduced, readGeneratedReplayDifferences(differences, true), observed, arms, artifactFolder);
}
