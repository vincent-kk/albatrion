import type { Form } from '../../../../../structures/state/types/form';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { enqueue } from '../../../utils/queue/enqueue';

/** Recompute the accepted reading and force a newly selected formula. */
export function updateSelectedLeaf(form: Form, next: number, before: SelectedFacts, after: SelectedFacts): void {
  if (after.accept !== before.accept || after.derived !== before.derived)
    setLeaf(form, next, form.readAccepted[next](form, next, form.stored[form.slot[next]]));
  if (after.derived?.expression !== before.derived?.expression)
    form.selectionTopoAt = form.revision;
  if (after.derived && after.derived.expression !== before.derived?.expression) {
    form.forcedAt[next] = form.revision;
    enqueue(form, next);
  }
  if (before.derived && !after.derived) form.detachedRules?.add(next);
}
