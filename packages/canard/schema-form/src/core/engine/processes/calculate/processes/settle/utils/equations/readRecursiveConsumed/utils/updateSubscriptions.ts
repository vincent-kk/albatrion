import type { FormReading } from '../../../../../../structures/state/types/formReading';
import { journalCall } from '../../../journal/journalCall';

/** Reconcile the actual external subscribers, including shared anchors. */
export function updateSubscriptions(state: FormReading, id: number, before: Set<number>, after: Set<number>): void {
  for (const owner of before) if (!after.has(owner)) {
    const subscribers = state.extReaders[owner]!;
    subscribers.delete(id);
    journalCall(state, () => subscribers.add(id));
  }
  for (const owner of after) if (!before.has(owner)) {
    const subscribers = state.extReaders[owner] ??= new Set<number>();
    subscribers.add(id);
    journalCall(state, () => { subscribers.delete(id); });
  }
}
