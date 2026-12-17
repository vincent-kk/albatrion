import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import {
  INACTIVE_VALUE_PROPERTY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import type { ContributionInput } from '../../../contract/types/graphInput';
import type { SelectedFacts, SelectionContribution } from '../../../graph/types/selection';
import { orderReferenceSettings } from '../../../../../../foundations/utils/selection/orderReferenceSettings';

/**
 * Read the rule settings of the selected facets (MODEL 112, 114, 116).
 * @param selected - The canonical selected contributions with their bound controls.
 * @param facets - The subset eligible to supply rules.
 * @returns The resulting controls, default, required names and exit settings.
 */
export function readSelectedRules(selected: readonly SelectionContribution[], facets: ReadonlySet<ContributionInput>):
  Pick<SelectedFacts, 'flagCells' | 'derived' | 'default' | 'requiredNames' | 'exit'> {
  let derived: SelectedFacts['derived'];
  let fallback: unknown;
  let unset: boolean | undefined;
  let inactiveValue: unknown;
  const required = new Set<string>();
  const flagCells: number[] = [];
  for (const { input, flags } of selected) {
    if (!facets.has(input)) continue;
    for (const name of input.required ?? []) required.add(name);
    flagCells.push(...flags);
  }
  const rules = selected.length > 1 ? orderReferenceSettings(selected, ({ input }) => input.referencePriority) : selected;
  for (const { input, derived: bound } of rules) {
    if (!facets.has(input)) continue;
    if (CONTROL_KEY.derived in input) derived = bound;
    if (input.default) fallback = input.default.value;
    if (CONTROL_KEY.unsetOnInactive in input) unset = typeof input.unsetOnInactive === 'boolean' ? input.unsetOnInactive : undefined;
    if (CONTROL_KEY.inactiveValue in input) inactiveValue = input.inactiveValue && INACTIVE_VALUE_PROPERTY in input.inactiveValue ? input.inactiveValue.value : undefined;
  }
  return {
    flagCells: Object.freeze(flagCells), derived, default: fallback,
    requiredNames: Object.freeze([...required]), exit: Object.freeze({ unset, inactiveValue }),
  };
}
