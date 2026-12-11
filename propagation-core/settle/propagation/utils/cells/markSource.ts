import { SOURCE } from '../../constants/journalMarkers';
import type { Form } from '../../types/form';

/**
 * Keep a slot's stored source as it was at the operation's first touch, before it is overwritten.
 * @param form - The form; appends to `sourceTouched` and `sourceBefore` and stamps `sourceAt`.
 * @param at - An address slot about to receive a new stored source. A repeat touch in the same operation does nothing.
 *
 * The stamp and both lists are restored by a journaled undo when the operation fails.
 */
export function markSource(form: Form, at: number) {
  if (form.sourceAt[at] === form.operation) return;
  // A failed operation leaves the stamp and the list as they were (journaled like every persistent write).
  {
    const previous = form.sourceAt[at];
    form.journal.push(
      SOURCE,
      () => {
        form.sourceAt[at] = previous;
        form.sourceTouched.pop();
        form.sourceBefore.pop();
      },
      0,
    );
  }
  form.sourceAt[at] = form.operation;
  form.sourceTouched.push(at);
  form.sourceBefore.push(form.stored[at]);
}
