import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { canPreserveGeneratedTaintSignature } from './canPreserveGeneratedTaintSignature';
import { formatBorrowReplayLiteral } from './formatBorrowReplayLiteral';
import { artifactFolder } from './artifactFolder';
import { readGeneratedFailureSignature } from './readGeneratedFailureSignature';
import { readGeneratedReplayChecks } from './readGeneratedReplayChecks';
import { readGeneratedReplayDifferences } from './readGeneratedReplayDifferences';
import { saveGeneratedFreshLoad } from './saveGeneratedFreshLoad';
import { saveGeneratedFailure } from './saveGeneratedFailure';
import { shrinkBorrowReplay } from './shrinkBorrowReplay';
import { readContextReplayCandidate } from './judgeGeneratedScene/readContextReplayCandidate';

/** Both replay results whose comparison a generated witness preserves. */
interface ReplayArms {
  readonly actual: ReturnType<typeof runDefaultReplay>;
  readonly expected: ReturnType<typeof runDefaultReplay>;
}

/**
 * Compare a replay and reduce a failing one while its first channel still fails.
 * @param name - Seed and replay order used in the failure artifact
 * @param scene - Authored generated scene
 * @param compare - Runs the replay oracles and returns both results when saving evidence
 * @param freshRun - Current bundle for value checks from a fresh load of the final value
 * @returns Nothing on equality; throws with a replay for any change
 */
export function judgeGeneratedScene(
  name: string, scene: ReplayScene, compare: (scene: ReplayScene, retainArms?: true) => ReplayArms | undefined,
  freshRun?: typeof runDefaultReplay,
): void {
  const read = (candidate: ReplayScene) => readGeneratedReplayChecks(() => { compare(candidate); });
  const original = read(scene);
  if (!original.length) return;
  const observed = readGeneratedReplayDifferences(original, true);
  if (artifactFolder)
    writeFileSync(join(artifactFolder, name + '.first.ts'), 'export const differences = ' + formatBorrowReplayLiteral(observed) + ';\n');

  const signature = readGeneratedFailureSignature(original[0]);
  const stillFails = (candidate: ReplayScene) => {
    try {
      if (!canPreserveGeneratedTaintSignature(candidate, original[0], signature, freshRun)) return false;
      const matches = (failure: (typeof original)[number]) => readGeneratedFailureSignature(failure) === signature;
      return readGeneratedReplayChecks(() => { compare(candidate); }, matches).some(matches);
    } catch {
      // Removing a field can make an operation's target unreachable.
      return false;
    }
  };
  const contextCandidate = original[0].channel.endsWith('caller context identity')
    ? readContextReplayCandidate(scene)
    : undefined;
  const start = contextCandidate && stillFails(contextCandidate) ? contextCandidate : scene;
  const reduced = shrinkBorrowReplay(start, stillFails, 60);

  let arms: ReplayArms | undefined;
  const differences = readGeneratedReplayChecks(() => { arms = compare(reduced, true); });
  if (!arms) throw new Error('Missing replay arms for ' + name);
  if (artifactFolder && freshRun) saveGeneratedFreshLoad(artifactFolder, name, freshRun, reduced, arms.actual, arms.expected);
  throw saveGeneratedFailure(name, reduced, readGeneratedReplayDifferences(differences, true), observed, arms, artifactFolder);
}
