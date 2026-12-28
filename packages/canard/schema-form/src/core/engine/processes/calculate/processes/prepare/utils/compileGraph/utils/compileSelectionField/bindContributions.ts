import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { SelectionContribution } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindWatchReads } from '../bindWatchReads';
import { bindSelectionContribution } from './bindSelectionContribution';

/**
 * Bind each formula and watch list separately so the selection can choose their suppliers independently.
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
  const hasFormula = candidates.some((edge) =>
    edge.contributions.some((input) => input.derived),
  );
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
      if (hasFormula && input.watch) {
        const watch = bindWatchReads(unit, field, input.watch, context);
        if (typeof watch === 'string') return watch;
        contributions.push({ ...result, watch });
      } else contributions.push(result);
    }
  return contributions.sort((left, right) =>
    unit.compareContributions(left.input, right.input),
  );
}
