import type { ReplayScene } from '../types';
import { readGeneratedReplayChecks } from './readGeneratedReplayChecks';
import { saveGeneratedFailure } from './saveGeneratedFailure';
import { shrinkBorrowReplay } from './shrinkBorrowReplay';

/**
 * Compare a replay and reduce a failing one while its first channel still fails.
 * @param name - Seed and replay order used in the failure artifact
 * @param scene - Authored generated scene
 * @param compare - Replays the scene and compares it with the desired oracles
 * @returns Nothing on equality; throws with a pasteable witness on inequality
 */
export function judgeGeneratedScene(
  name: string, scene: ReplayScene, compare: (scene: ReplayScene) => void,
): void {
  const read = (candidate: ReplayScene) => readGeneratedReplayChecks(() => compare(candidate));
  const original = read(scene);
  if (!original.length) return;
  const channel = original[0].channel.replace(/ at capture -?\d+$/, '');
  let differences = original;
  const reduced = shrinkBorrowReplay(scene, (candidate) => {
    try {
      const observed = read(candidate);
      if (!observed.some(({ channel: key }) => key.replace(/ at capture -?\d+$/, '') === channel)) return false;
      differences = observed;
      return true;
    } catch {
      // Removing a field can make an operation's target unreachable.
      return false;
    }
  });
  throw saveGeneratedFailure(name, reduced, differences);
}
