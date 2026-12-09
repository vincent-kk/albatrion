import type { SolveInput } from '../../../../../types/solve';
import type { FieldSource } from '../../../../../types/sourceState';
import { verifyTrace } from '../../../../../../utils/trace/verifyTrace';

/**
 * Check the selected source reference against the installed and invocation-local journals. A slot that
 * no journal marks keeps its source; a marked slot, or a Solve without journals, verifies the source
 * read at the slot.
 * @param input - Solve with the journals that cover its working version
 * @param source - Source shared with the earlier occurrence
 * @returns Whether the selected source remains installed at this typed slot
 */
export function isCurrentCheckpointSource(input: SolveInput, source: FieldSource): boolean {
  const journal = input.canonicalBindings;
  const current = !journal ? input.sources.get(source.slot)
    : journal.edits.has(source.slot) ? journal.edits.get(source.slot)
      : journal.installedEdits?.has(source.slot) ? journal.installedEdits.get(source.slot)
        : source;
  return verifyTrace([source], [current]);
}
