import { orderReferenceSettings } from '../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { ContributionInput } from '../../types/graphInput';

/** Who supplies each setting that takes one value; a setting that nobody states is absent. */
export interface SettingSuppliers {
  /** Gives the default value. */
  default?: ContributionInput;
  /** A blank formula supplies as well: it switches off the ones before it. */
  derived?: ContributionInput;
  /** Gives the whole list of watched addresses. */
  watch?: ContributionInput;
  /** Gives the handler. */
  inject?: ContributionInput;
  /** Decides whether an empty value is left out. */
  omitEmpty?: ContributionInput;
  /** Decides whether empty items at the end are left out. */
  omitTrailingEmpty?: ContributionInput;
}

/**
 * Pick the supplier of each setting that takes one value: the last declaration that states it, where a declaration beside a
 * `$ref` comes after its target. Each setting is picked on its own, so a formula and its watch list can have two suppliers.
 * @param facets - The declarations that give settings (`selectFacets`), in total order.
 * @param ordered - The same ones in the order in which settings replace each other, where the place of a template tells it.
 * @returns The suppliers.
 */
export function pickSuppliers(
  facets: readonly ContributionInput[],
  ordered?: readonly ContributionInput[],
): SettingSuppliers {
  const suppliers: SettingSuppliers = {};
  const settings =
    ordered ??
    (facets.length < 2
      ? facets
      : orderReferenceSettings(
          facets,
          ({ referencePriority }) => referencePriority,
        ));
  for (const input of settings) {
    if (input.default) suppliers.default = input;
    if (input.derived) suppliers.derived = input;
    if (input.watch) suppliers.watch = input;
    if (input.inject) suppliers.inject = input;
    if (input.omitEmpty !== undefined) suppliers.omitEmpty = input;
    if (input.omitTrailingEmpty !== undefined)
      suppliers.omitTrailingEmpty = input;
  }
  return suppliers;
}
