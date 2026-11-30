import type { SourceEditor } from '../../../types/sourceInstall';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Transfer an unbound raw item and its contents to the selected kind's binding.
 * @param sources - Working version after allocation
 * @param from - Provisional slot containing supplied input
 * @param to - Selected kind's slot
 * @param selected - Allocated binding and lifetime, if present
 */
export function rebindSourceSubtree(
  sources: SourceEditor,
  from: string,
  to: string,
  selected?: FieldSource,
): void {
  const input = sources.get(from);
  if (!input) return;
  const binding = selected ?? input;
  const { unboundItem: _unbound, ...content } = input;
  sources.set(to, {
    ...content,
    slot: to,
    template: binding.template,
    path: binding.path,
    parentSlot: binding.parentSlot,
    parent: binding.parent,
    instance: binding.instance,
  });
  if (from === to) return;
  sources.set(from, undefined);
  for (const source of sources.values()) {
    if (!source.slot.startsWith(`${from}/`)) continue;
    const slot = to + source.slot.slice(from.length);
    const parentSlot =
      source.parentSlot === undefined
        ? undefined
        : to + source.parentSlot.slice(from.length);
    sources.set(source.slot, undefined);
    sources.set(slot, { ...source, slot, parentSlot });
  }
}
