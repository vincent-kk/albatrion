import type { Form } from '../../../../../structures/state/types/form';
import { alignLoadedOriginals } from '../../../utils/instances/alignLoadedOriginals';
import { publishSolved } from '../publishSolved';

/**
 * Close a form's first operation that installed something (MODEL 84: a field appears relative to the operation's
 * appearance baseline, and nothing is live before the first operation, so every live field arrives, as at the mount;
 * a first input that installed nothing leaves no trace and is not closed here, see `runOperation`). Every item takes
 * the portion of the load data at its position as its original (`alignLoadedOriginals`), and the whole solved state is
 * published, since nothing was published before (`publishSolved`).
 * @param form - The form after its first input, `form.operation` above 0; its `loadData` is the configured snapshot
 *   or the data a first load supplied.
 */
export function settleFirst(form: Form) {
  alignLoadedOriginals(form, 0);
  publishSolved(form);
}
