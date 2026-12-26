import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { BlueprintGate } from '../../../../../../structures/blueprint';

/**
 * Tell whether a gate shows or hides the whole field instead of applying one of its contributions.
 * @param gate - A gate relative to the field.
 * @param actives - The conditions authored for the field itself (`collectFieldActives`).
 * @returns True for such a condition and for the `active` an entry of the parent's `controls.fields` gives the field.
 */
export function isFieldActive(
  { kind, hostEdges, schemaPath, isFieldsEntry }: BlueprintGate,
  actives: ReadonlySet<string>,
): boolean {
  if (kind !== CONTROL_KEY.active) return false;
  if (hostEdges.length === 0) return actives.has(schemaPath);
  return hostEdges.length === 1 && isFieldsEntry === true;
}
