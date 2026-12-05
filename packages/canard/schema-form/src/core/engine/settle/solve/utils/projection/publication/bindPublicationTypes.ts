import type { CheckpointRows } from '../candidate/rows/CheckpointRows';
import type { PublicationField } from './PublicationField';

/**
 * Install exact native kind and rank references before sealing the selected branch.
 * @param captures - Sparse notes produced in native assembly's child visits
 * @param checkpoint - Writable rows of the selected layout
 * @returns Nothing. The selected rows own their distinct references.
 */
export function bindPublicationTypes(
  captures: Map<string, PublicationField> | undefined,
  checkpoint: CheckpointRows,
): void {
  if (!captures) return;
  for (const [pointer, field] of captures) {
    const { native, children } = field;
    if (native) {
      checkpoint.bindPublishedNativeInputs(native.slot, native.types, native.rank);
      delete field.native;
    }
    bindPublicationTypes(children, checkpoint);
    if (!field.local && !children?.size) captures.delete(pointer);
  }
}
