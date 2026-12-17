import type { FormInput } from '../../../../../structures/contract/types/formInput';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Rank extent authorities in the root's authored declaration order (MODEL 306).
 * @param units - Every compiled template.
 * @param compare - The FormInput contribution comparator.
 */
export function rankLayoutFormulas(
  units: readonly CompileUnit[],
  compare: FormInput['compareContributions'],
): void {
  const entries = units.flatMap(({ graph }) =>
    [...(graph.layoutFormulas ?? [])].map(([local, contribution]) => ({
      graph,
      local,
      contribution,
    })),
  );
  entries.sort((left, right) => compare(left.contribution, right.contribution));
  entries.forEach(({ graph, local }, rank) =>
    (graph.layoutFormulaRanks ??= new Map()).set(local, rank),
  );
}
