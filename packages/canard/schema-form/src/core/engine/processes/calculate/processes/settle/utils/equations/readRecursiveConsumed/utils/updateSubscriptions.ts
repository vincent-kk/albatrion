import { UNDO } from '../../../../constants/journalKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { journalCall } from '../../../journal/journalCall';

/** Reconcile the actual external subscribers, including shared anchors. */
export function updateSubscriptions(state: State, id: number, before: Set<number>, after: Set<number>): void {
  for (const owner of before) if (!after.has(owner)) {
    const subscribers = state.extReaders[owner]!;
    subscribers.delete(id);
    journalCall(state, UNDO, () => subscribers.add(id));
  }
  for (const owner of after) if (!before.has(owner)) {
    const subscribers = state.extReaders[owner] ??= new Set<number>();
    subscribers.add(id);
    journalCall(state, UNDO, () => { subscribers.delete(id); });
  }
}
