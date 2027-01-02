import type { ContributionInput } from '../../../contract/types/graphInput';
import { canWriteFormula } from '../../../contract/utils/declarations/canWriteFormula';
import { pickSuppliers } from '../../../contract/utils/declarations/pickSuppliers';
import type { SelectedFacts, SelectionContribution } from '../../../graph/types/selection';

/**
 * Read the rule settings of the selected facets, the handler among them.
 * @param selected - The canonical selected contributions with their bound controls, in the order they have at the place.
 * @param facets - The subset eligible to supply rules.
 * @param settings - The selected declarations in the order in which settings replace each other, where the place tells it.
 * @returns The resulting controls, default and required names.
 */
export function readSelectedRules(
  selected: readonly SelectionContribution[],
  facets: readonly ContributionInput[],
  settings?: readonly ContributionInput[],
):
  Pick<SelectedFacts, 'flagCells' | 'derived' | 'isDerived' | 'handler' | 'watch' | 'default' | 'omitEmpty' | 'omitTrailingEmpty' | 'requiredNames'> {
  const required = new Set<string>();
  const flagCells: number[] = [];
  const supplying = new Set(facets);
  const suppliers = selected.filter(({ input }) => supplying.has(input));
  for (const { input, flags } of suppliers) {
    for (const name of input.required ?? []) required.add(name);
    flagCells.push(...flags);
  }
  const inputs = suppliers.map(({ input }) => input);
  const picked = pickSuppliers(
    inputs,
    settings?.filter((input) => supplying.has(input)),
  );
  const readBound = (input: ContributionInput | undefined) =>
    input && suppliers[inputs.lastIndexOf(input)];
  return {
    flagCells: Object.freeze(flagCells),
    derived: readBound(picked.derived)?.derived,
    isDerived: canWriteFormula(picked.derived),
    handler: picked.inject,
    watch: readBound(picked.watch)?.watch,
    default: picked.default?.default?.value,
    omitEmpty: picked.omitEmpty?.omitEmpty,
    omitTrailingEmpty: picked.omitTrailingEmpty?.omitTrailingEmpty,
    requiredNames: Object.freeze([...required]),
  };
}
