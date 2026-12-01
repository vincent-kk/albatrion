import type { Blueprint } from '../../../../blueprint';
import type { SourceEditor } from '../../../types/sourceInstall';
import type { FieldSource } from '../../../types/sourceState';
import { collectSourceSubtree } from '../../../utils/sources/collectSourceSubtree';
import { hasStoredContent } from '../../../utils/sources/hasStoredContent';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Transfer supplied item input while leaving withheld named children in their owning fold.
 * @param sources - Working version after allocation
 * @param blueprint - Templates that address the reached source subtree
 * @param from - Existing slot containing supplied input
 * @param selected - Destination kind's binding and lifetime
 */
export function rebindSourceSubtree(
  sources: SourceEditor,
  blueprint: Blueprint,
  from: string,
  selected: FieldSource,
): void {
  const input = sources.get(from);
  if (!input) return;
  const to = selected.slot;
  const isSplitTransfer =
    from !== to && input.isCurrentItemFold && input.storage === 'split';
  const { rawContainer } = input;
  const retainedObject =
    isSplitTransfer && rawContainer !== 'object' ? input.object : undefined;
  const transferable =
    isSplitTransfer
      ? {
          ...input,
          object: rawContainer === 'object' ? input.object : undefined,
          array: rawContainer === 'array' ? input.array : undefined,
        }
      : input;
  const {
    unboundItem: _unbound,
    isCurrentItemFold: _current,
    ...content
  } = transferable;
  sources.set(to, {
    ...content,
    slot: to,
    template: selected.template,
    path: selected.path,
    parentSlot: selected.parentSlot,
    parent: selected.parent,
    instance: selected.instance,
    ...(from === to && input.isCurrentItemFold && { isCurrentItemFold: true }),
  });
  if (from === to) return;
  const children = collectSourceSubtree(
    sources,
    blueprint.nodes[input.template],
    from,
    readStorageTemplates(blueprint.root, input.path),
  );
  const retained: FieldSource[] = [];
  for (const source of children) {
    if (source.slot === from) continue;
    const token = source.path[input.path.length];
    if (
      isSplitTransfer &&
      (rawContainer === undefined ||
        (rawContainer === 'array') !== (typeof token === 'number'))
    ) {
      if (typeof token === 'number') sources.set(source.slot, undefined);
      else retained.push(source);
      continue;
    }
    sources.set(source.slot, undefined);
    const slot = to + source.slot.slice(from.length);
    const parentSlot =
      source.parentSlot === undefined
        ? undefined
        : to + source.parentSlot.slice(from.length);
    sources.set(slot, { ...source, slot, parentSlot });
  }
  if (
    isSplitTransfer &&
    (retainedObject || retained.some(hasStoredContent))
  ) {
    sources.set(from, {
      ...input,
      storage: 'split',
      value: undefined,
      rawContainer: retainedObject ? 'object' : undefined,
      object: retainedObject,
      array: undefined,
    });
  } else {
    sources.set(from, undefined);
    for (const source of retained) sources.set(source.slot, undefined);
  }
}
