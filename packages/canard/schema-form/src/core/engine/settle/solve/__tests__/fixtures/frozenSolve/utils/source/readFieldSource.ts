// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BlueprintNode } from '../../../../../../../blueprint/index';
import type { FieldPath } from '../../../../../../types/address';
import type { ModelValue } from '../../../../../../types/modelData';
import type { SolveInput } from '../../../../../../types/solve';
import type { FieldSource } from '../../../../../../types/sourceState';
import { allocateSourceMembership } from '../../../../../../utils/sources/allocateSourceMembership';

/**
 * Bind a field at its current address to a retained slot or a proposed new slot.
 * @param input - Store with a stable slot lookup
 * @param template - Shape proposed at the addressed occurrence
 * @param path - Address with distinct property and array position tokens
 * @param parent - Owning slot when the field is a child
 * @param supplied - Child portion of a container source when no separate source is installed
 * @param sources - Store of the selected owner when it differs from the current installation
 * @returns Source snapshot for the binding
 */
export const readFieldSource = (
  input: SolveInput,
  template: BlueprintNode,
  path: FieldPath,
  parent?: FieldSource,
  supplied?: ModelValue,
  sources = input.sources,
): FieldSource => {
  const slot = input.resolveSourceSlot(path, template.id, parent?.slot);
  if (template.kind === 'virtual') supplied = undefined;
  return (
    sources.get(slot) ?? {
      slot,
      parentSlot: parent?.slot,
      path,
      template: template.id,
      ...allocateSourceMembership(path, parent),
      value: supplied,
    }
  );
};
