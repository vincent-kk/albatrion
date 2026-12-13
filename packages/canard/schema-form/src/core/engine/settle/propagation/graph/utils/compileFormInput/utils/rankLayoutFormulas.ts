import type { FormInput } from '../../../../../types/engineContract/formInput';
import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Rank extent authorities in the root's authored declaration order (MODEL 306).
 * @param units - Every compiled template.
 * @param compare - The FormInput contribution comparator.
 */
export function rankLayoutFormulas(units: readonly CompileUnit[], compare: FormInput['compareContributions']): void {
  const entries = units.flatMap(({ g }) => [...(g.layoutFormulas ?? [])].map(([local, contribution]) => ({ g, local, contribution })));
  entries.sort((left, right) => compare(left.contribution, right.contribution));
  entries.forEach(({ g, local }, rank) => (g.layoutFormulaRanks ??= new Map()).set(local, rank));
}
