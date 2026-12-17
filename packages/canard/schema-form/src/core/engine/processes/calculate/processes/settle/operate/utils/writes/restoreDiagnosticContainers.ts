import type { Form } from '../../../../../structures/state/types/form';
import { markChanged } from '../../../utils/cells/markChanged';

/**
 * Restore working container readings before the next operation after a failed first Solve (MODEL 345).
 * @param form - The form with the preceding operation's separate diagnostic publication.
 */
export function restoreDiagnosticContainers(form: Form): void {
  for (const [id, value] of form.diagnosticOutputs ?? []) {
    form.solved[id] = value;
    form.twin[id] = null;
    markChanged(form, id);
  }
  form.diagnosticOutputs = undefined;
}
