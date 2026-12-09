// Frozen for judge W from src/core/engine/settle/utils/sources/readSourceAt.ts at 544b08ba1.
import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { FieldSource } from '@/schema-form/core/engine/settle/types/sourceState';
import { allocateSourceMembership } from './allocateSourceMembership';
import { sourceSlot } from './sourceSlot';

/**
 * Look up a source without installing an absent binding.
 * @param sources - Current overlay over the installation
 * @param template - Schema that supplies this binding
 * @param path - Concrete token path
 * @param parent - Enclosing bound source, absent for the root
 * @param recordAllocation - Collect a missing raw binding when it is being written.
 * @returns Installed or empty slot
 */
export function readSourceAt(
  sources: ReadonlyMap<string, FieldSource>,
  template: BlueprintNode,
  path: FieldPath,
  parent?: FieldSource,
  recordAllocation?: (slot: string) => void,
): FieldSource {
  const slot = sourceSlot(path, template.id, parent?.slot);
  const current = sources.get(slot);
  if (current) return current;
  recordAllocation?.(slot);
  return {
    slot,
    path,
    template: template.id,
    parentSlot: parent?.slot,
    parent: parent?.instance,
    ...allocateSourceMembership(path, parent),
    value: undefined,
  };
}
