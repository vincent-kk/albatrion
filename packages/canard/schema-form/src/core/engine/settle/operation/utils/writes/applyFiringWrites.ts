import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { InjectReturns, InjectionRefusal } from '../../../types/reactions';
import type { LineageCounts } from '../../../types/solve';
import type { WriteStep } from '../../../types/writeStep';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { applyStepWrite } from './applyStepWrite';

/**
 * Stage one firing's writes at the current layer position.
 * @param step - Raw sources and temporary readings affected by earlier accepted returns
 * @param writes - Defined writes from this firing, in handler order
 * @param lineage - Counts already charged for this firing
 * @param laterRefusal - First syntactic refusal after the normalized prefix
 * @returns First unresolved declaration address, or successful installation of every effective write
 */
export function applyFiringWrites(
  step: WriteStep,
  writes: InjectReturns['writes'],
  lineage: LineageCounts | undefined,
  laterRefusal?: InjectionRefusal,
): InjectionRefusal | undefined {
  const sources = new StoreOverlay(step.sources);
  const staged = { ...step, sources, applied: step.applied.slice() };
  const inherited = lineage ?? new Map();
  for (const write of writes) {
    if (applyStepWrite(staged, write, inherited)) continue;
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
  sources.flush((slot, source) => step.sources.set(slot, source));
  step.applied.push(...staged.applied.slice(step.applied.length));
  return undefined;
}
