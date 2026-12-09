import type { BlueprintNode } from '../../../blueprint';

/**
 * Read both layouts of a field whose routes support different child addresses.
 * @param layouts - All authored layouts that reach one address
 * @returns Named and positioned layouts when both are declared
 */
export function readMixedContainerLayouts(layouts: readonly BlueprintNode[]) {
  const object = layouts.find(({ childEntries }) => childEntries.length > 0);
  const array = layouts.find(
    ({ item, prefixItems }) => item !== undefined || prefixItems !== undefined,
  );
  return object && array ? { object, array } : undefined;
}
