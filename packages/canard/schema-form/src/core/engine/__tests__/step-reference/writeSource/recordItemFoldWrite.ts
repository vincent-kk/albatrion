import type { FoldedSlot } from '../itemFoldState';

/**
 * Preserve a selected candidate's source until the next Solve assigns this write.
 * @param slot - Item place being written, possibly with only one candidate.
 */
export function recordItemFoldWrite(slot: FoldedSlot): void {
  const fold = slot.itemFold;
  if (fold && !fold.beforeWrite)
    fold.beforeWrite = {
      instance: slot.instance,
      raw: structuredClone(slot.raw),
      children: structuredClone(slot.children),
      itemCount: slot.itemCount,
      itemChildren: structuredClone(slot.itemChildren),
      objectSource: structuredClone(slot.objectSource),
    };
}
