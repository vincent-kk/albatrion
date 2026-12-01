import type { Blueprint } from '../../../../blueprint';
import type { SourceEditor } from '../../../types/sourceInstall';
import type { FieldSource } from '../../../types/sourceState';
import { collectSourceSubtree } from '../../../utils/sources/collectSourceSubtree';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Transfer an unbound raw item and its contents to the selected kind's binding.
 * @param sources - Working version after allocation
 * @param blueprint - Templates that address the reached source subtree
 * @param from - Provisional slot containing supplied input
 * @param selected - Destination kind's binding and lifetime
 * @param previous - Departing fold's subtree before the step, absent on initial binding
 */
export function rebindSourceSubtree(
  sources: SourceEditor,
  blueprint: Blueprint,
  from: string,
  selected: FieldSource,
  previous?: readonly FieldSource[],
): void {
  const input = sources.get(from);
  if (!input) return;
  const to = selected.slot;
  const {
    unboundItem: _unbound,
    isCurrentItemFold: _current,
    ...content
  } = input;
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
  const moved = collectSourceSubtree(
    sources,
    blueprint.nodes[input.template],
    from,
    readStorageTemplates(blueprint.root, input.path),
  );
  for (const source of moved) {
    sources.set(source.slot, undefined);
    if (source.slot === from) continue;
    const slot = to + source.slot.slice(from.length);
    const parentSlot =
      source.parentSlot === undefined
        ? undefined
        : to + source.parentSlot.slice(from.length);
    sources.set(slot, { ...source, slot, parentSlot });
  }
  for (const source of previous ?? []) sources.set(source.slot, source);
}
