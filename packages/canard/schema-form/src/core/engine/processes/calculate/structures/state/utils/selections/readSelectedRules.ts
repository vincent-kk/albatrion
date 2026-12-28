import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { ContributionInput } from '../../../contract/types/graphInput';
import type { SelectedFacts, SelectionContribution } from '../../../graph/types/selection';
import { orderReferenceSettings } from '../../../../../../foundations/utils/selection/orderReferenceSettings';

/**
 * Read the rule settings of the selected facets, and the handler of the last selected contribution that has one.
 * @param selected - The canonical selected contributions with their bound controls, in the order they have at the place.
 * @param facets - The subset eligible to supply rules.
 * @returns The resulting controls, default and required names.
 */
export function readSelectedRules(selected: readonly SelectionContribution[], facets: ReadonlySet<ContributionInput>):
  Pick<SelectedFacts, 'flagCells' | 'derived' | 'isDerived' | 'handler' | 'watch' | 'default' | 'omitEmpty' | 'omitTrailingEmpty' | 'requiredNames'> {
  let derived: SelectedFacts['derived'];
  let isDerived = false;
  let handler: SelectedFacts['handler'];
  let watch: SelectedFacts['watch'];
  let fallback: unknown;
  let omitEmpty: boolean | undefined;
  let omitTrailingEmpty: boolean | undefined;
  const required = new Set<string>();
  const flagCells: number[] = [];
  for (const { input, flags } of selected) {
    if (!facets.has(input)) continue;
    for (const name of input.required ?? []) required.add(name);
    flagCells.push(...flags);
  }
  const rules = selected.length > 1 ? orderReferenceSettings(selected, ({ input }) => input.referencePriority) : selected;
  for (const { input, derived: bound, watch: paths } of rules) {
    if (input.inject) handler = input;
    if (!facets.has(input)) continue;
    if (CONTROL_KEY.derived in input) {
      derived = bound;
      isDerived = input.derived !== undefined && !input.derived.isBlank;
    }
    if (paths) watch = paths;
    if (input.default) fallback = input.default.value;
    if ('omitEmpty' in input) omitEmpty = input.omitEmpty;
    if ('omitTrailingEmpty' in input) omitTrailingEmpty = input.omitTrailingEmpty;
  }
  return {
    flagCells: Object.freeze(flagCells), derived, isDerived, handler, watch, default: fallback, omitEmpty, omitTrailingEmpty,
    requiredNames: Object.freeze([...required]),
  };
}
