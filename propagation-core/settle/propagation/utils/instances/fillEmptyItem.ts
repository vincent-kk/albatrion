import { LEAF } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isEmptyItemKind } from '../readings/isEmptyItemKind';

/**
 * Turn an install of no value at a leaf item root into the empty item's `null` source (MODEL 144, `isEmptyItemKind`;
 * MODEL 140: its output is the `null` placeholder), at a member position only. The model does not say which installs
 * create it; the tests assert it for an
 * item added without a value and an item cleared with `undefined` (emptyLeafSources.test.ts, exitPolicies.test.ts).
 *
 * @param form - the mounted form; read only.
 * @param id - an occurrence id; only a leaf that is an array's item root is affected.
 * @param value - the value about to be installed.
 * @returns `null` for an undefined value at such an item root, else `value` unchanged.
 */
export function fillEmptyItem(form: Form, id: number, value: unknown): unknown {
  if (value !== undefined || form.kind[id] !== LEAF || !isEmptyItemKind(form, id)) return value;
  // A vacated prefix place (at or beyond the member count) holds no item, so nothing stands for one there (MODEL 86).
  return form.pos[id] < form.members[form.parent[id]] ? null : value;
}
