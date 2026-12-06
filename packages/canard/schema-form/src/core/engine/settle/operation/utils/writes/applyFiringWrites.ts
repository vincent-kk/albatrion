import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { InjectReturns, InjectionRefusal } from '../../../types/reactions';
import type { LineageCounts } from '../../../types/solve';
import type { WriteStep } from '../../../types/writeStep';
import { createLineage } from '../../../utils/budget/createLineage';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { applyStepWrite } from './applyStepWrite';

/**
 * Stage one firing's writes at the current layer position.
 * A write of the wrong shape to a virtual group is refused alone; the firing's other writes are installed.
 * @param step - Raw sources and temporary readings affected by earlier accepted returns
 * @param writes - Defined writes from this firing, in handler order
 * @param lineage - Counts already charged for this firing
 * @param laterRefusal - First syntactic refusal after the normalized prefix
 * @returns First unresolved declaration address, which discards the whole return; otherwise the
 * `INVALID_VIRTUAL_NODE_VALUES` error of the first refused virtual group write, or nothing when
 * every effective write was installed
 * @throws Any other error a write raises, with nothing installed
 */
export function applyFiringWrites(
  step: WriteStep,
  writes: InjectReturns['writes'],
  lineage: LineageCounts | undefined,
  laterRefusal?: InjectionRefusal,
): InjectionRefusal | SchemaFormError | undefined {
  const sources = new StoreOverlay(step.sources);
  const refusedValuePaths: string[] = [];
  const staged = {
    ...step,
    sources,
    applied: step.applied.slice(),
    addressedWrites: step.addressedWrites && new Map(step.addressedWrites),
    refuseValue: (path: string) => {
      refusedValuePaths.push(path);
    },
  };
  const inherited = createLineage([lineage]);
  let refused: SchemaFormError | undefined;
  for (const write of writes) {
    let isValid: boolean;
    try {
      isValid = applyStepWrite(staged, write, inherited);
    } catch (error) {
      if (
        !(error instanceof SchemaFormError) ||
        error.code !== FormErrorCode.InvalidVirtualNodeValues
      )
        throw error;
      refused ??= error;
      continue;
    }
    if (isValid) continue;
    const { target, origin } = write;
    const path =
      'segments' in target
        ? joinPointer(target.segments)
        : 'path' in target
          ? joinPointer(target.path.map(String))
          : '';
    return { path, address: origin.address ?? path };
  }
  if (laterRefusal) return laterRefusal;
  sources.flush((slot, source, extent) => step.sources.set(slot, source, extent));
  for (const path of refusedValuePaths) step.refuseValue?.(path);
  step.applied.push(...staged.applied.slice(step.applied.length));
  if (step.addressedWrites && staged.addressedWrites)
    for (const [path, coversChildren] of staged.addressedWrites)
      step.addressedWrites.set(path, coversChildren);
  return refused;
}
