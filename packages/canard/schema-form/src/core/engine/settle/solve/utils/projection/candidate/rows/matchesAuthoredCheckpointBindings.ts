import { readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../../../types/projectedField';
import type { CheckpointRow } from './CheckpointRow';

/**
 * Prove a compact row's canonical frames without allocating its expansion.
 * @param before - Row whose stored authored bindings would be reopened
 * @param current - Existing ordinal after the current projection's geometry closes
 * @param field - Concrete field supplying the new bound frames
 * @returns Whether the same authored declaration sequence and frames are present
 */
export function matchesAuthoredCheckpointBindings(
  before: CheckpointRow,
  current: CheckpointRow,
  field: ProjectedField,
): boolean {
  if (before.bindings || current.bindings ||
    before.reading?.context.dataPath !== field.pointer) return false;
  const authored = before.entry?.declarations ?? before.template.declarations;
  if (authored !== (current.entry?.declarations ?? current.template.declarations)) return false;
  const anchor = authored.find(({ role, context, gates }) =>
    role === 'declaration' && context === 'conjunction' && gates.length === 0,
  )?.ownTypes;
  const { pointer } = field;
  for (const declaration of field.declarations) {
    if (declaration.typeAnchor !== anchor) return false;
    let end = pointer.length;
    for (let frame: typeof declaration.gateFrame | undefined = declaration.gateFrame; frame; frame = frame.parent) {
      if (frame.pointer.length !== end || !pointer.startsWith(frame.pointer)) return false;
      end = readParentPointerEnd(pointer, end);
    }
    if (end !== -1) return false;
  }
  return true;
}
