import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { FieldSource } from '../../types/sourceState';
import { allocateSourceMembership } from './allocateSourceMembership';
import { sourceSlot } from './sourceSlot';

/**
 * Look up a source without installing an absent binding.
 * @param sources - Current overlay over the installation
 * @param template - Schema that supplies this binding
 * @param path - Concrete token path
 * @param parent - Enclosing bound source, absent for the root
 * @returns Installed or empty slot
 */
export function readSourceAt(
  sources: ReadonlyMap<string, FieldSource>,
  template: BlueprintNode,
  path: FieldPath,
  parent?: FieldSource,
): FieldSource {
  const slot = sourceSlot(path, template.id, parent?.slot);
  return (
    sources.get(slot) ?? {
      slot,
      path,
      template: template.id,
      parentSlot: parent?.slot,
      parent: parent?.instance,
      ...allocateSourceMembership(path, parent),
      value: undefined,
    }
  );
}
