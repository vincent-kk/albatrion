// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { FieldPath } from '../../../../../../types/address';
import type { SolveInput } from '../../../../../../types/solve';
import { isWithinPath } from '../../../../../../utils/readings/isWithinPath';
import { readSuppliedPortion } from './readSuppliedPortion';

/**
 * Read a whole effective assignment to a terminal boundary from this step.
 * @param writes - Effective source writes after equal-write suppression.
 * @param path - Typed address of the field whose strategy was selected.
 * @returns Explicit payload, including a clear, or no whole assignment.
 */
export function readTerminalReplacement(
  writes: SolveInput['provenance'],
  path: FieldPath,
) {
  for (let index = writes.length - 1; index >= 0; index--) {
    const write = writes[index];
    if (write.mode === 'replace' && isWithinPath(write.path, path))
      return { value: readSuppliedPortion(writes.slice(index), path) };
  }
  return undefined;
}
