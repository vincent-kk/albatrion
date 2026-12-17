import type { FieldNodeRecord } from '../../../../structures/record';
import { scheduleValidationSlot } from '../validationScheduling';
import { dropFieldNodeRevealBaselines } from './dropFieldNodeRevealBaselines';
import { notifyFieldNodeRevealReleased } from './notifyFieldNodeRevealReleased';

/** Release quiet entries through the scheduled generation without extending older lifetimes.
 * @param node - Live occurrence owning the owed generation and slot token.
 * @returns Nothing; re-arm completes before release listeners can append again. */
export const scheduleFieldNodeRevealDrop = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => {
  const root = node.rootNode;
  const runtime = root.runtime;
  if (root.isDisposed || !runtime.isRevealDropOwed || runtime.revealDropTask)
    return;
  const token = {};
  const generation = runtime.revealBaselineGeneration ?? 0;
  runtime.revealDropTask = token;
  scheduleValidationSlot(() => {
    if (root.isDisposed || runtime.revealDropTask !== token) return;
    if (runtime.isValidationPending) {
      runtime.isRevealDropOwed = false;
      runtime.revealDropTask = undefined;
      return;
    }
    const remains = dropFieldNodeRevealBaselines(root, generation);
    if (remains) {
      runtime.isRevealDropOwed = true;
      scheduleFieldNodeRevealDrop(root);
    }
    notifyFieldNodeRevealReleased(root);
  });
};
