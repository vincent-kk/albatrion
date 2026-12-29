import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { SettingSuppliers } from '../../../../../structures/contract/utils/declarations/pickSuppliers';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Bind the output options stated for one field. A field without `omitEmpty` follows its position in the data
 * (`omitsEmpty`), so nothing is bound for it.
 * @param graph - The compiled template; gains the field's options.
 * @param id - The field's local coordinate.
 * @param suppliers - Who supplies the settings of the field.
 */
export function bindProjectionOptions(
  graph: Graph,
  id: number,
  suppliers: SettingSuppliers<ContributionInput>,
): void {
  const omitEmpty = suppliers.omitEmpty?.omitEmpty;
  if (omitEmpty !== undefined)
    (graph.omitEmpty ??= new Map()).set(id, omitEmpty);
  if (suppliers.omitTrailingEmpty?.omitTrailingEmpty)
    (graph.omitTrailingEmpty ??= new Set()).add(id);
}
