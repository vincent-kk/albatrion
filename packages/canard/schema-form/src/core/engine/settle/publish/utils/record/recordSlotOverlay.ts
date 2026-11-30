import { getItemEntries } from '../../../../blueprint';
import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { InactiveSlotOverlay } from '../../../../record';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { readSlotSourceTree } from '../../../utils/slots/readSlotSourceTree';
import { sourceSlot } from '../../../utils/sources/sourceSlot';

/**
 * Adapt an installed source to the frozen inactive read channels.
 * @param state - Mounted source bindings at the selected checkpoint
 * @param source - Inactive candidate's installed raw channels
 * @param template - Template used by the record's inactive read surface
 * @returns A read projection when the binding has content
 */
export function recordSlotOverlay(
  state: SettlementState,
  source: FieldSource,
  template: BlueprintNode,
): InactiveSlotOverlay | undefined {
  const children = new Map<BlueprintChildEntry, InactiveSlotOverlay>();
  const entries =
    source.rawContainer === 'array'
      ? Array.from({ length: source.array?.length ?? 0 }, (_, index) =>
          getItemEntries(template, index),
        ).flat()
      : template.childEntries;
  for (const entry of entries) {
    const name =
      source.rawContainer === 'array' ? Number(entry.name) : entry.name;
    const original = getItemEntries(
      state.blueprint.nodes[source.template],
      Number(name),
    ).find(({ node }) => node.kind === entry.node.kind);
    const child = state.sources.get(
      sourceSlot(
        [...source.path, name],
        source.rawContainer === 'array'
          ? (original?.node.id ?? entry.node.id)
          : (state.blueprint.nodes[source.template].childEntries.find(
              ({ name }) => name === entry.name,
            )?.node.id ?? entry.node.id),
        source.slot,
      ),
    );
    if (!child) continue;
    const overlay = recordSlotOverlay(state, child, entry.node);
    if (overlay) children.set(entry, overlay);
  }
  if (
    source.value === undefined &&
    source.object === undefined &&
    source.array === undefined &&
    !children.size
  )
    return;
  const overlay = {
    isWhole: true,
    source: source.value,
    extras:
      source.rawContainer === 'array'
        ? source.array?.rawExtras.map(({ value }) => value)
        : source.object,
    itemCount: source.array?.length,
    children,
  } satisfies InactiveSlotOverlay;
  return template.kind === 'array' && source.array !== undefined
    ? { ...overlay, source: readSlotSourceTree(template, undefined, overlay) }
    : overlay;
}
