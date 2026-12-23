import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { SelectionContribution } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindSelectionContribution } from './bindSelectionContribution';

/**
 * Bind every declaration and overlay the candidates of an address contribute, in author order.
 * @param unit - The graph being compiled.
 * @param field - The address's first field occurrence.
 * @param candidates - Edges of the address in layout order.
 * @param context - The context coordinate.
 * @returns The contributions, or the first refusal.
 */
export function bindContributions(
  unit: CompileUnit,
  field: number,
  candidates: readonly EdgeInput[],
  context: number,
): SelectionContribution[] | string {
  const contributions: SelectionContribution[] = [];
  for (const edge of candidates)
    for (const input of edge.contributions) {
      const result = bindSelectionContribution(
        unit,
        field,
        edge,
        input,
        context,
      );
      if (typeof result === 'string') return result;
      contributions.push(result);
    }
  return contributions.sort((left, right) =>
    unit.compareContributions(left.input, right.input),
  );
}
