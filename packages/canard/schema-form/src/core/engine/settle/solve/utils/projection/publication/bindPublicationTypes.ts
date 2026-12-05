import type { CheckpointRows } from '../candidate/rows/CheckpointRows';
import type { PublicationField } from './PublicationField';

/**
 * Install the exact native type arrays from the selected branch before sealing it.
 * @param captures - Sparse notes produced in native assembly's child visits
 * @param checkpoint - Writable rows of the selected layout
 * @returns Nothing. The selected rows own their distinct type references.
 */
export function bindPublicationTypes(
  captures: Map<string, PublicationField> | undefined,
  checkpoint: CheckpointRows,
): void {
  if (!captures) return;
  for (const [pointer, field] of captures) {
    const { native, children } = field;
    if (native) {
      checkpoint.bindPublishedNativeTypes(native.slot, native.types);
      delete field.native;
    }
    bindPublicationTypes(children, checkpoint);
    if (!field.local && !children?.size) captures.delete(pointer);
  }
}
