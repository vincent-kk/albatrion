import { UNDO } from '../../constants/journalKinds';
import type { Form } from '../../../../structures/state/types/form';
import { journalCall } from '../journal/journalCall';

/**
 * Record a portion the current load or one of its defaults installed, independently of later formulas.
 * @param form - The mounted form and active load scope.
 * @param slot - The source slot initialized during the load.
 * @param value - The initial portion, including an explicitly absent one.
 */
export function recordLoadInitial(form: Form, slot: number, value: unknown): void {
  const initial = form.loadInitial;
  if (!form.loading || !initial) return;
  const held = initial.has(slot);
  const before = initial.get(slot);
  initial.set(slot, value);
  journalCall(form, UNDO, () => {
    if (held) initial.set(slot, before);
    else initial.delete(slot);
  });
}
