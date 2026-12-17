import { K_ARRAY, K_NULL, K_OBJECT } from '../../../contract/utils/kinds/kindBits';
import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import { readSelection } from '../selections/readSelection';
import type { Form } from '../../types/form';

/**
 * Read the empty scalar item's `null` placeholder (MODEL 144).
 * @param form - The form; reads the parent's kind and the occurrence's accepted kinds.
 * @param id - An occurrence id.
 * @param memberOnly - Require installed membership when supplying a placeholder. An explicit null source can also be read in a reserved position.
 * @returns Null for an empty scalar item, or undefined when the occurrence has no such placeholder.
 */
export function readEmptyItemPlaceholder(form: Form, id: number, memberOnly = true): null | undefined {
  const up = form.parent[id];
  if (up < 0 || form.kind[up] !== ARRAY) return undefined;
  const graph = form.template[id];
  const local = form.local[id];
  const accept = graph.selections?.has(local) ? readSelection(form, id)?.accept : undefined;
  if ((accept ?? graph.accept[local]) & (K_NULL | K_OBJECT | K_ARRAY)) return undefined;
  const position = form.pos[form.slot[id]];
  return !memberOnly || (position >= 0 && position < form.members[up]) ? null : undefined;
}
