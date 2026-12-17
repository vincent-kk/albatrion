import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { readEmptyItemPlaceholder } from '../../../../../structures/state/utils/readings/readEmptyItemPlaceholder';

/**
 * Read the public placeholder when a live scalar item's source is absent.
 * @param form - The committed form.
 * @param id - The occurrence whose source is being read.
 * @returns The live position's placeholder, when the occurrence is eligible.
 */
export function readRawSource(form: Form, id: number): unknown {
  if (!form.live[id] || form.kind[id] !== LEAF) return undefined;
  return readEmptyItemPlaceholder(form, id);
}
