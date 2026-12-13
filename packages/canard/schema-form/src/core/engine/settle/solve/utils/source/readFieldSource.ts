import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { allocateSourceMembership } from '../../../utils/sources/allocateSourceMembership';

/**
 * Bind a field at its current address to a retained slot or a proposed new slot.
 * @param input - Store with a stable slot lookup
 * @param slot - Position already resolved by the requesting projector
 * @param template - Shape proposed at the addressed occurrence
 * @param path - Address with distinct property and array position tokens
 * @param parent - Owning slot when the field is a child
 * @param supplied - Child portion of a container source when no separate source is installed
 * @param sources - Store of the selected owner when it differs from the current installation
 * @returns Source snapshot and the original installed binding, if it exists
 */
export const readFieldSource = (
  input: SolveInput,
  slot: string,
  template: BlueprintNode,
  path: FieldPath,
  parent?: FieldSource,
  supplied?: ModelValue,
  sources = input.sources,
) => {
  if (template.kind === 'virtual') supplied = undefined;
  const installed = sources.get(slot);
  const source: FieldSource = installed ?? {
      slot,
      parentSlot: parent?.slot,
      path,
      template: template.id,
      ...allocateSourceMembership(path, parent),
      value: supplied,
  };
  return { source, installed };
};
