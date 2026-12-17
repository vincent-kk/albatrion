import type { EdgeInput, LayoutInput } from '../../../../../../structures/contract/types/graphInput';

/**
 * Read the array layouts as candidates of each shared item or prefix address.
 * @param owners - Array edges carrying layouts at the address.
 * @returns Their consolidated layout in declaration order.
 */
export function readItemCandidates(owners: readonly EdgeInput[]): LayoutInput {
  if (owners.length === 1) return owners[0].layout();
  const properties = new Set<EdgeInput>();
  const prefix: Set<EdgeInput>[] = [];
  const items = new Set<EdgeInput>();
  for (const owner of owners) {
    const layout = owner.layout();
    for (const entry of layout.properties) properties.add(entry);
    for (let index = 0; index < layout.prefix.length; index++) {
      const candidates = prefix[index] ??= new Set();
      for (const entry of layout.prefix[index]) candidates.add(entry);
    }
    for (const entry of layout.items ?? []) items.add(entry);
  }
  return { properties: [...properties], prefix: prefix.map((edges) => [...edges]), items: items.size ? [...items] : undefined };
}
