import { arrayItemTemplate } from '../../arrayItemTemplate';
import { arraySlots } from '../../arraySlots';
import { isArrayTemplate } from '../../isArrayTemplate';
import type { FoldedSlot, ItemFoldSource } from '../../itemFoldState';
import type { Template } from '../../types';

/** One selected or retained source on the slot that owns its storage. */
interface StoredSource {
  /** Position shared by the candidate kinds. */
  slot: FoldedSlot;
  /** Storage of the candidate, including its own lifetime. */
  source: ItemFoldSource;
  /** Candidate kind when the position separates its sources by kind. */
  key?: string;
  /** Template shared by the source's kinds. */
  template: Template;
}

/**
 * Visit all stored sources, including independently retained item kinds.
 * @param template - Schema at this address.
 * @param slot - Slot that owns the selected and retained sources.
 * @returns Stored occurrences in parent-first order.
 */
export function* listStoredSources(
  template: Template,
  slot: FoldedSlot,
): Generator<StoredSource> {
  const sources: [string | undefined, ItemFoldSource][] = [
    [slot.itemFold?.key, slot],
    ...(slot.itemFold?.retained ?? []),
  ];
  for (const [key, source] of sources) {
    yield { slot, source, key, template };
    for (const [name, child] of template.properties) {
      const stored = source.children.get(name);
      if (stored) yield* listStoredSources(child, stored);
    }
    if (isArrayTemplate(template))
      for (const [index, stored] of arraySlots(source)) {
        const child = arrayItemTemplate(template, Number(index));
        if (child) yield* listStoredSources(child, stored);
      }
  }
}
