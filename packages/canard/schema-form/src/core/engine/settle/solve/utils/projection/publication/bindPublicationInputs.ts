import type { ModelValue } from '../../../../types/modelData';
import { readOutput } from '../../../../utils/readings/readOutput';
import type { CheckpointRows } from '../candidate/rows/CheckpointRows';
import type { PublicationField } from './PublicationField';

/**
 * Install exact native kind and rank references before sealing the selected branch.
 * @param captures - Sparse notes produced in native assembly's child visits
 * @param checkpoint - Writable rows of the selected layout
 * @param output - Exact public root used to test the retained-reading proof
 * @param publishesTypes - Whether the ordered load type channel observes native kinds
 * @returns Nothing. The selected rows own their distinct references.
 */
export function bindPublicationInputs(
  captures: Map<string, PublicationField> | undefined,
  checkpoint: CheckpointRows, output: ModelValue, publishesTypes: boolean,
): void {
  if (!captures) return;
  for (const [pointer, field] of captures) {
    const { native, children } = field;
    if (native) {
      if (publishesTypes || !native.canKeepReading ||
        !Object.is(readOutput(output, pointer), native.canKeepReading.output))
        checkpoint.bindPublishedNativeInputs(native.instance, native.slot, native.types, native.rank);
      delete field.native;
    }
    bindPublicationInputs(children, checkpoint, output, publishesTypes);
    if (!field.local && !children?.size) captures.delete(pointer);
  }
}
