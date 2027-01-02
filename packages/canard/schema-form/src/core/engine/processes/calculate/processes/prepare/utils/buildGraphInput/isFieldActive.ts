import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { BlueprintGate } from '../../../../../../structures/blueprint';

/**
 * Tell whether a gate shows or hides the whole field instead of applying one of its contributions. The gate itself knows
 * whether a fragment states it. Its address does not tell: a definition can stand for the field and for a piece of it.
 * @param gate - A gate relative to the field.
 * @returns True for an `active` of the field or of what its `$ref` reaches, and for the one an entry of the parent's
 *   `controls.fields` gives the field.
 */
export function isFieldActive({
  kind,
  hostEdges,
  isFragmentActive,
  isFieldsEntry,
}: BlueprintGate): boolean {
  if (kind !== CONTROL_KEY.active) return false;
  if (hostEdges.length === 0) return !isFragmentActive;
  return hostEdges.length === 1 && isFieldsEntry === true;
}
