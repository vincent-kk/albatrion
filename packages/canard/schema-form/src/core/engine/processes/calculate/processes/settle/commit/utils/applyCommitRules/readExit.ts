import type { Form } from '../../../../../structures/state/types/form';
import type { SelectedExit } from '../../../../../structures/graph/types/selection';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Read the exit settings of a departing field at the preceding boundary.
 * @param form - The settled form with any captured exit settings.
 * @param id - The departing occurrence, or -1 for the form's fallback.
 * @returns Its selected unset control and replacement.
 */
export function readExit(form: Form, id: number): SelectedExit {
  if (id < 0) return { unset: form.unsetOnInactive, inactiveValue: undefined };
  const graph = form.template[id];
  const local = form.local[id];
  if (graph.selections?.has(local)) {
    const selected = form.exitAtBase?.get(id) ?? readSelection(form, id)?.exit;
    if (selected) return selected;
  }
  return { unset: graph.unset[local], inactiveValue: graph.hasInactiveValue[local] ? graph.inactiveValue[local] : undefined };
}
