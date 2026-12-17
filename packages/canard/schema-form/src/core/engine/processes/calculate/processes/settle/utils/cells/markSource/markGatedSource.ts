import type { Form } from '../../../../../structures/state/types/form';
import { enqueueRawReaders } from '../../selections/enqueueRawReaders';
import { enqueueStoredHostReaders } from '../../selections/enqueueStoredHostReaders';
import { markSource } from '../markSource';

/** Wake reachable raw and enclosing host readers before journaling the source. */
export function markGatedSource(form: Form, at: number): void {
  if (form.template[at]?.rawReaders) enqueueRawReaders(form, at);
  if (form.graph.hasStoredHostReaders) enqueueStoredHostReaders(form, at);
  markSource(form, at);
}
