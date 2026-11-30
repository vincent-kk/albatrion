import { getItemEntries } from '../../../../blueprint';
import type { BlueprintChildEntry } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldReading } from '../../../types/solvedState';

/**
 * Select the public template for one solved child binding.
 * @param parent - Existing public parent occurrence
 * @param field - Selected child with a concrete source slot
 * @param state - Analysis and installed source bindings of the operation
 * @returns A bound edge usable by the public record factory
 */
export function recordBinding<Self extends FieldNodeRecord<Self>>(
  parent: Self,
  field: Pick<FieldReading, 'path' | 'slot'>,
  state: SettlementState,
): BlueprintChildEntry | undefined {
  const token = field.path.at(-1);
  if (token === undefined || field.slot === undefined) return;
  const slot = state.sources.get(field.slot);
  const template = slot && state.blueprint.nodes[slot.template];
  if (!template) return;
  const candidates =
    typeof token === 'number'
      ? getItemEntries(parent.blueprintNode, token)
      : parent.blueprintNode.childEntries;
  const name = String(token);
  return (
    candidates.find(
      ({ name: key, node }) =>
        key === name &&
        node.kind === template.kind &&
        node.schemaPath === template.schemaPath,
    ) ?? {
      name,
      node: template,
      declarations: template.declarations,
      hostPath: parent.path,
    }
  );
}
