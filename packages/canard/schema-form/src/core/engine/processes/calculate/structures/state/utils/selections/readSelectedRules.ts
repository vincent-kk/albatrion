import type { ContributionInput } from '../../../contract/types/graphInput';
import { canWriteFormula } from '../../../contract/utils/declarations/canWriteFormula';
import { pickSuppliers } from '../../../contract/utils/declarations/pickSuppliers';
import type { SelectedFacts, SelectionContribution } from '../../../graph/types/selection';

/**
 * Read the rule settings of the selected facets, the handler among them.
 * @param selected - The canonical selected contributions with their bound controls, in the order they have at the place.
 * @param facets - The subset eligible to supply rules.
 * @returns The resulting controls, default and required names.
 */
export function readSelectedRules(selected: readonly SelectionContribution[], facets: ReadonlySet<ContributionInput>):
  Pick<SelectedFacts, 'flagCells' | 'derived' | 'isDerived' | 'handler' | 'watch' | 'default' | 'omitEmpty' | 'omitTrailingEmpty' | 'requiredNames'> {
  const required = new Set<string>();
  const flagCells: number[] = [];
  const suppliers = selected.filter(({ input }) => facets.has(input));
  for (const { input, flags } of suppliers) {
    for (const name of input.required ?? []) required.add(name);
    flagCells.push(...flags);
  }
  const picked = pickSuppliers(suppliers, ({ input }) => input);
  return {
    flagCells: Object.freeze(flagCells),
    derived: picked.derived?.derived,
    isDerived: canWriteFormula(picked.derived?.input),
    handler: picked.inject?.input,
    watch: picked.watch?.watch,
    default: picked.default?.input.default?.value,
    omitEmpty: picked.omitEmpty?.input.omitEmpty,
    omitTrailingEmpty: picked.omitTrailingEmpty?.input.omitTrailingEmpty,
    requiredNames: Object.freeze([...required]),
  };
}
