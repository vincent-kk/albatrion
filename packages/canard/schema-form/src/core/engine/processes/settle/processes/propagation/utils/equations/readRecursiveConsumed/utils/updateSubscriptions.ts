import { UNDO } from '../../../../constants/journalKinds';
import type { Form } from '../../../../../../structures/state/types/form';
import { journalCall } from '../../../journal/journalCall';

/** Reconcile the actual external subscribers, including shared anchors. */
export function updateSubscriptions(form: Form, id: number, before: Set<number>, after: Set<number>): void {
  for (const owner of before) if (!after.has(owner)) {
    const subscribers = form.extReaders[owner]!;
    subscribers.delete(id);
    journalCall(form, UNDO, () => subscribers.add(id));
  }
  for (const owner of after) if (!before.has(owner)) {
    const subscribers = form.extReaders[owner] ??= new Set<number>();
    subscribers.add(id);
    journalCall(form, UNDO, () => { subscribers.delete(id); });
  }
}
