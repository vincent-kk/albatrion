import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';
import { capturePublicationField } from './capturePublicationField';
import { publicationCapture } from './publicationCapture';
import type { PublicationField } from './PublicationField';

/**
 * Collect exceptions inside one native assembly's existing child walk.
 * @returns A recording callback and a publisher for the same native branch value.
 */
export function capturePublicationChildren() {
  const table = publicationCapture.current?.branches;
  let captures: Map<string, PublicationField> | undefined;
  return {
    record(field: ProjectedField, localOutput: ModelValue): void {
      if (!table) return;
      const captured = capturePublicationField(field, localOutput);
      if (!captured) return;
      (captures ??= new Map()).set(field.pointer, captured);
    },
    /**
     * Bind the actual fallback reference to the occurrence already recorded above.
     * @param field - Selected child supplied at this positional slot
     * @param position - Fresh empty object or array placed by native assembly
     * @returns Nothing. The captured local value remains independent of this alias.
     */
    recordPosition(field: ProjectedField, position: ModelValue): void {
      const child = captures?.get(field.pointer);
      if (!child?.local) return;
      child.position = position;
      publicationCapture.current?.positionChanges.add(field.pointer);
    },
    finish<Value extends object>(value: Value): Value {
      if (captures) table?.set(value, captures);
      return value;
    },
  };
}
