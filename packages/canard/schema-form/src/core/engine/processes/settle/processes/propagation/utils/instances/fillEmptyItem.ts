import { ARRAY, LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { readEmptyItemPlaceholder } from '../../../../structures/state/utils/readings/readEmptyItemPlaceholder';

/**
 * Turn an install of no value at a leaf item root into the empty item's `null` source (MODEL 144;
 * MODEL 140: its output is the `null` placeholder), at a member position only. The model does not say which installs
 * create it; the tests assert it for an
 * item added without a value and an item cleared with `undefined` (emptyLeafSources.test.ts, exitPolicies.test.ts).
 * Gated inputs leave the placeholder to the commit so a position still hidden receives no new source.
 *
 * @param form - the mounted form; read only.
 * @param id - an occurrence id; only a leaf that is an array's item root is affected.
 * @param value - the value about to be installed.
 * @returns `null` for an undefined value at such an item root, else `value` unchanged.
 */
export function fillEmptyItem(form: Form, id: number, value: unknown): unknown {
  if (form.graph.contractGates || value !== undefined || form.kind[id] !== LEAF) return value;
  return form.kind[form.parent[id]] === ARRAY ? readEmptyItemPlaceholder(form, id) : undefined;
}
