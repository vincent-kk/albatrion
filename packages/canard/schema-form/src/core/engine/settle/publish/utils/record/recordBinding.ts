import { getItemEntries } from '../../../../blueprint';
import type { BlueprintChildEntry } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldReading } from '../../../types/solvedState';

/**
 * Select the public template for one solved child binding: the alternative the solution selected.
 * @param parent - Existing public parent occurrence
 * @param field - Selected child with its address and selected template
 * @param state - Analysis holding the template nodes
 * @returns A bound edge usable by the public record factory, absent at the root
 */
export function recordBinding<Self extends FieldNodeRecord<Self>>(
  parent: Self,
  field: Pick<FieldReading, 'path' | 'template'>,
  state: SettlementState,
): BlueprintChildEntry | undefined {
  const token = field.path.at(-1);
  if (token === undefined) return;
  const template = state.blueprint.nodes[field.template];
  if (!template) return;
  const candidates =
    typeof token === 'number'
      ? getItemEntries(parent.blueprintNode, token)
      : parent.blueprintNode.childEntries;
  const name = String(token);
  return (
    candidates.find(
      ({ name: key, node }) => key === name && node.id === template.id,
    ) ?? {
      name,
      node: template,
      declarations: template.declarations,
      hostPath: parent.path,
      templateGates: new Map(
        template.declarations.flatMap(({ gates }) =>
          gates.map((gate) => [gate, gate] as const),
        ),
      ),
    }
  );
}
