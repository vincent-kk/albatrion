import type { SolveInput } from '../../../../../types/solve';
import type { FieldSource } from '../../../../../types/sourceState';

/**
 * Check the selected source reference against the installed and invocation-local journals.
 * @param input - Solve with the journals that cover its working version
 * @param source - Source shared with the earlier occurrence
 * @returns Whether the selected source remains installed at this typed slot
 */
export function isCurrentCheckpointSource(input: SolveInput, source: FieldSource): boolean {
  const journal = input.canonicalBindings;
  if (!journal) return input.sources.get(source.slot) === source;
  if (journal.edits.has(source.slot)) return journal.edits.get(source.slot) === source;
  if (journal.installedEdits?.has(source.slot)) return journal.installedEdits.get(source.slot) === source;
  return true;
}
