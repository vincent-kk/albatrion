import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { findItemOwner } from './findItemOwner';
import { sourceSlot } from './sourceSlot';

/**
 * Resolve a child template: a named child's only template, or the fold owning a position.
 * @param template - Parent template with the admitted candidate list
 * @param path - Complete child address of a named or positioned binding
 * @param parentSlot - Owned array/object slot
 * @param sources - Installed sources at this step
 * @param baseline - Completed solution of the step before its earliest write
 * @returns The owning fold's template, else the first authored candidate; absence for an untemplated child
 */
export function findTemplate(
  template: BlueprintNode,
  path: FieldPath,
  parentSlot: string,
  sources: ReadonlyMap<string, FieldSource>,
  baseline: SolvedBaseline,
): BlueprintNode | undefined {
  const token = path.at(-1);
  if (typeof token !== 'number')
    return template.childEntries.find(({ name }) => name === token)?.node;
  const entries = getItemEntries(template, token);
  const owner = findItemOwner(
    entries,
    ({ node }) => sources.get(sourceSlot(path, node.id, parentSlot)),
    (instance) => baseline.fields.has(instance),
  );
  return owner?.entry.node ?? entries[0]?.node;
}
