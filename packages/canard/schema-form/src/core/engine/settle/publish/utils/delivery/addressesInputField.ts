import {
  isDescendantPath,
  joinPointer,
} from '@/schema-form/helpers/jsonPointer';

import type { Blueprint } from '../../../../blueprint';
import type { InputSourceBinding } from '../../types/inputScreen';

/**
 * Decide whether an explicit write covers a field, using the member's addresses.
 * @param blueprint - Template analysis for virtual membership.
 * @param field - Field at the position it held in this member.
 * @param writes - Explicit targets; true covers the target's full subtree.
 * @returns Whether this member addressed this field or its data.
 */
export function addressesInputField(
  blueprint: Blueprint,
  field: InputSourceBinding,
  writes: ReadonlyMap<string, boolean> | undefined,
): boolean {
  if (!writes?.size) return false;
  const template = blueprint.nodes[field.template];
  const path = joinPointer(field.path.map(String));
  if (addressesPath(path, writes)) return true;
  if (template.kind !== 'virtual') return false;
  const host = field.path.slice(0, -1).map(String);
  return (template.fields ?? []).some((name) =>
    addressesPath(joinPointer([...host, name]), writes),
  );
}

/**
 * Match the field itself, a written descendant, or an ancestor written whole.
 * @param path - Canonical pointer of the field.
 * @param writes - Canonical explicit write targets and their coverage.
 * @returns Whether a recorded address covers the field.
 */
function addressesPath(
  path: string,
  writes: ReadonlyMap<string, boolean>,
): boolean {
  for (const [written, coversChildren] of writes)
    if (
      written === path ||
      isDescendantPath(written, path) ||
      (coversChildren && isDescendantPath(path, written))
    )
      return true;
  return false;
}
