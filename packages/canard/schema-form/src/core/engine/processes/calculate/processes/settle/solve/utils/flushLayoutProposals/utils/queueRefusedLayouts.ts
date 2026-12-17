import type { Form } from '../../../../../../structures/state/types/form';
import { markChanged } from '../../../../utils/cells/markChanged';

/**
 * Publish the refused calculated projections and keep their supplying equations reachable (MODEL 304, 345).
 * @param form - The working form retaining the last completed candidate sweep.
 */
export function queueRefusedLayouts(form: Form): void {
  for (const [id, { authority }] of form.injections!.layoutProposals!) {
    form.pending.push(authority.field);
    markChanged(form, id);
  }
}
