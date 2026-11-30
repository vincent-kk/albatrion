import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../record';
import { getBlueprintNodeIdentity } from '../../../utils/nodeIdentity/getBlueprintNodeIdentity';
import type { FieldSource } from '../../types/sourceState';
import { SettlementRecord } from '../../utils/modelState/SettlementRecord';
import { readInstalledSource } from '../../utils/sources/readInstalledSource';

/**
 * Capture the kept sources of every binding that no published field occupies.
 * @param root - Any record of the mounted form; its root holds the settlement state
 * @returns Addresses, kinds and interpreted kept source trees, parents before their descendants
 */
export const collectRetainedSlotSources = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): { path: string; kind: string; source: unknown }[] => {
  const settlement = root.rootNode.runtime.settlementState;
  if (!(settlement instanceof SettlementRecord)) return [];
  const { state } = settlement;
  const live = new Set<string>();
  for (const field of (state.diagnostic ?? state.baseline).fields.values())
    if (field.slot !== undefined) live.add(field.slot);
  const children = new Map<string | undefined, FieldSource[]>();
  for (const source of state.sources.values()) {
    const siblings = children.get(source.parentSlot);
    if (siblings) siblings.push(source);
    else children.set(source.parentSlot, [source]);
  }
  const result: { path: string; kind: string; source: unknown }[] = [];
  const visit = (slot: string | undefined): void => {
    for (const source of children.get(slot) ?? []) {
      if (source.parentSlot !== undefined && !live.has(source.slot)) {
        const template = state.blueprint.nodes[source.template];
        result.push({
          path: joinPointer(source.path.map(String)),
          kind: getBlueprintNodeIdentity(template),
          source: readInstalledSource(
            state.sources,
            state.baseline,
            template,
            source,
          ),
        });
      }
      visit(source.slot);
    }
  };
  visit(undefined);
  return result;
};
