import { isRecord } from '../../isRecord';
import type { FoldedSlot, ItemFoldSource } from '../../itemFoldState';
import { hasNamedFoldSource } from './retainNamedFoldSource/hasNamedFoldSource';

/**
 * Separate an outgoing object's named sources from the input being bound.
 * @param slot - Current position after its input is installed.
 * @param key - Kinds belonging to the fold that is leaving.
 * @returns The named source of the outgoing fold, when it has retained data.
 */
export function retainNamedFoldSource(
  slot: FoldedSlot,
  key: string,
): ItemFoldSource | undefined {
  if (!key.split(',').includes('object') || isRecord(slot.raw)) return;
  if (
    slot.objectSource === undefined &&
    ![...slot.children.values()].some(hasNamedFoldSource)
  )
    return;
  const retained: ItemFoldSource = {
    instance: slot.instance,
    raw: slot.objectSource,
    children: slot.children,
    itemChildren: slot.itemChildren && new Map(),
    objectSource: slot.objectSource,
  };
  slot.children = new Map();
  slot.objectSource = undefined;
  return retained;
}
