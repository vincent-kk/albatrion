import type { ContributionInput, EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { SelectionContribution } from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindWatchReads } from '../bindWatchReads';
import { bindSelectionContribution } from './bindSelectionContribution';

/**
 * Bind every declaration and overlay the candidates of an address contribute, in author order. Each formula also
 * observes the paths that any of them watches.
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
  const watched = contributions.some(({ derived }) => derived)
    ? bindWatchReads(unit, field, readInputs(candidates), context)
    : [];
  if (typeof watched === 'string') return watched;
  if (watched.length > 0)
    for (const { derived } of contributions)
      derived?.reads.push(...watched.filter((read) => !derived.reads.includes(read)));
  return contributions.sort((left, right) =>
    unit.compareContributions(left.input, right.input),
  );
}

/** Read every declaration of an address. */
function readInputs(candidates: readonly EdgeInput[]): ContributionInput[] {
  return candidates.flatMap(({ contributions }) => contributions);
}
