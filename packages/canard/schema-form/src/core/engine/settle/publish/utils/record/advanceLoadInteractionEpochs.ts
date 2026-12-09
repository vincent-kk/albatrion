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
    advanceRecordEpoch(current, clearMemos, delivery);
    for (const child of current.children ?? []) pending.add(child);
  }
  const suspended = clearMemos ? node.runtime.suspendedRecords : undefined;
  if (suspended)
    for (const held of suspended.values())
      if (!pending.has(held)) advanceRecordEpoch(held, clearMemos, delivery);
}

/**
 * Invalidate one record's interaction state without following its child links.
 * @param node - Record in the reset scope, including a held record hidden by diagnostics
 * @param clearMemos - Whether this reset replaces the whole form
 * @param delivery - Public state changes captured before resetting display flags
 */
function advanceRecordEpoch<Self extends FieldNodeRecord<Self>>(
  node: Self,
  clearMemos: boolean,
  delivery: Publication<Self>,
): void {
  if (clearMemos) clearFieldNodeMemos(node);
  node.__interactionEpoch__ += 1;
  node.__state__ = captureFieldNodeChange(node, '__state__', {});
  delivery.changedNodes.add(node);
  (delivery.resetNodes ??= new Set()).add(node);
}
