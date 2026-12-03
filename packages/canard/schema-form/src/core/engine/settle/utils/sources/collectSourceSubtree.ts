import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import { readFixedPrefixLength } from './readFixedPrefixLength';
import { sourceSlot } from './sourceSlot';

/**
 * Capture immutable source records reachable through this binding's authored templates.
 * @param sources - Current source installation, including inactive children.
 * @param template - Layout of the root binding.
 * @param slot - Bound root key.
 * @param layouts - All static routes to the root binding.
 * @returns Source records within the reached subtree in parent-first order.
 */
export function collectSourceSubtree(
  sources: ReadonlyMap<string, FieldSource>,
  template: BlueprintNode,
  slot: string,
  layouts: readonly BlueprintNode[] = [template],
): readonly FieldSource[] {
  const captured = new Map<string, FieldSource>();
  const visited = new Set<string>();
  const pending = layouts.map((node) => ({ node, slot }));
  for (const binding of pending) {
    const source = sources.get(binding.slot);
    if (!source) continue;
    const { node } = binding;
    const occurrence = JSON.stringify([binding.slot, node.id]);
    if (visited.has(occurrence)) continue;
    visited.add(occurrence);
    captured.set(binding.slot, source);
    for (const { node: child, name } of node.childEntries)
      pending.push({
        node: child,
        slot: sourceSlot([...source.path, name], child.id, source.slot),
      });
    const length = Math.max(
      source.itemBindingCount ?? source.array?.length ?? 0,
      readFixedPrefixLength([node]),
    );
    for (let index = 0; index < length; index++)
      for (const { node: child } of getItemEntries(node, index))
        pending.push({
          node: child,
          slot: sourceSlot([...source.path, index], child.id, source.slot),
        });
  }
  return [...captured.values()];
}
