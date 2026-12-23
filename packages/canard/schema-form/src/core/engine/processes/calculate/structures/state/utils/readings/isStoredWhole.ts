import { ARRAY, LEAF } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';

/**
 * Tell whether a field's source is its stored payload whole, with no descendant addresses: a leaf, or an array with no
 * item template (MODEL 100: a terminal template stores each supplied portion whole at its address; MODEL 126: its
 * `node.source` is that whole stored payload). Every reader that assembles a source from the children stops here.
 * @param state - The state; reads the occurrence's kind and its template's item template.
 * @param id - An occurrence id.
 * @returns True for a leaf or an untemplated array.
 */
export function isStoredWhole(state: Pick<FormReading, 'kind' | 'template' | 'local'>, id: number): boolean {
  const kind = state.kind[id];
  return kind === LEAF || (kind === ARRAY && state.template[id].template[state.local[id]] === null);
}
