import { expect } from 'vitest';

import type { runDefaultReplay } from '../runDefaultReplay';
import type { ReplayScene } from '../types';
import { readGeneratedFailureSignature } from './readGeneratedFailureSignature';
import { readGeneratedReplayChecks } from './readGeneratedReplayChecks';
import { readReplayMismatchFingerprint } from './readReplayMismatchFingerprint';
import { artifactFolder, saveGeneratedFailure } from './saveGeneratedFailure';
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
 * @param compare - Replays the scene and compares it with the desired oracles
 * @param expectedFingerprint - Exact recorded failures for an unresolved replay difference
 * @returns Nothing on equality or an exact known failure; throws with a replay for any change
 */
export function judgeGeneratedScene(
  name: string, scene: ReplayScene, compare: (scene: ReplayScene) => ReplayArms,
  expectedFingerprint?: string,
): void {
  const read = (candidate: ReplayScene) => readGeneratedReplayChecks(() => { compare(candidate); });
  const original = read(scene);
  if (!original.length) {
    expect(expectedFingerprint, name + ' · recorded difference resolved').toBeUndefined();
    return;
  }
  const fingerprint = readReplayMismatchFingerprint(original);
  const known = fingerprint === expectedFingerprint;
  if (known && !artifactFolder) return;

  const signature = readGeneratedFailureSignature(original[0]);
  const reduced = shrinkBorrowReplay(scene, (candidate) => {
    try {
      return read(candidate).some((failure) => readGeneratedFailureSignature(failure) === signature);
    } catch {
      // Removing a field can make an operation's target unreachable.
      return false;
    }
  });

  let arms!: ReplayArms;
  const differences = readGeneratedReplayChecks(() => { arms = compare(reduced); });
  const failure = saveGeneratedFailure(name, reduced, differences, fingerprint, arms);
  if (!known) throw failure;
}
