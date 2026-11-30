import { captureFieldNodeChange } from '../../../../record';
import type { FieldNodeRecord, Publication } from '../../../../record';
import { clearFieldNodeMemos } from './clearFieldNodeMemos';

/**
 * Invalidate interaction presentation at a successful reset scope.
 * @param node - Public target, which can be a virtual group.
 * @param clearMemos - Whether this form load replaces all presentation memos.
 * @param delivery - Public state changes captured before resetting display flags.
 */
export function advanceLoadInteractionEpochs<Self extends FieldNodeRecord<Self>>(
  node: Self,
  clearMemos: boolean,
  delivery: Publication<Self>,
): void {
  const pending = new Set([node]);
  for (const current of pending) {
    if (clearMemos) clearFieldNodeMemos(current);
    current.__interactionEpoch__ += 1;
    if (Object.keys(current.__state__).length) {
      current.__state__ = captureFieldNodeChange(current, '__state__', {});
      delivery.changedNodes.add(current);
    }
    for (const child of current.children ?? []) pending.add(child);
  }
}
