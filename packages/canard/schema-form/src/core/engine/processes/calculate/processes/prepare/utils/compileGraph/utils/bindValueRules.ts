import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { canWriteFormula } from '../../../../../structures/contract/utils/declarations/canWriteFormula';
import type { SettingSuppliers } from '../../../../../structures/contract/utils/declarations/pickSuppliers';
import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import { REFUSAL_DERIVED_CONTAINER } from '../../../constants/compileRefusal';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Install the value rules of a compiled field.
 * @param unit - The template receiving the default.
 * @param suppliers - Who supplies the settings of the field.
 * @param id - The field's local coordinate.
 * @returns The formula's supplier, no formula, or the first refusal.
 */
export function bindValueRules(
  { graph }: CompileUnit,
  suppliers: SettingSuppliers<ContributionInput>,
  id: number,
): ContributionInput | string | undefined {
  const defaultValue = suppliers.default?.default?.value;
  if (defaultValue !== undefined) graph.defaults[id] = defaultValue;
  const formula = suppliers.derived;
  if (graph.kind[id] !== LEAF)
    return canWriteFormula(formula) ? REFUSAL_DERIVED_CONTAINER : undefined;
  return formula;
}
