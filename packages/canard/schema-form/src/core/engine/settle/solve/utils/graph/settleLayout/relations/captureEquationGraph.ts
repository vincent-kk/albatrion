import type { EquationResult } from '../../../../types/equationResult';
import type { EquationTable } from './EquationTable';

/**
 * Keep the equation data used by readiness independently of the working layout.
 * @param occurrences - Installed rules shared with the ordered relation
 * @param edges - Installed direct predecessors
 * @param trimmed - Arrays whose trailing positions may be masked
 * @returns Graph evidence that can outlive the projected tree and its registers
 */
export function captureEquationGraph(
  occurrences: EquationTable,
  edges: EquationResult['edges'],
  trimmed: EquationResult['trimmed'],
): Pick<EquationResult, 'equations' | 'edges' | 'trimmed'> {
  return {
    get equations() {
      return occurrences.observe();
    },
    edges,
    trimmed,
  };
}
