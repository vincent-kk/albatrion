import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { findItemOwner } from './findItemOwner';
import { sourceSlot } from './sourceSlot';

/**
 * Resolve the template a write or a move addresses: for a named child the alternative the preceding
 * solution selected, else the one of the slot's last raw write; for a position the fold owning it.
 * @param template - Parent template with the admitted candidate list
 * @param path - Complete child address of a named or positioned binding
 * @param parentSlot - Owned array/object slot
 * @param sources - Installed sources at this step
 * @param baseline - Completed solution of the step before its earliest write
 * @returns That template, else the first authored candidate; absence for an untemplated child
 */
export function findTemplate(
  template: BlueprintNode,
  path: FieldPath,
  parentSlot: string,
  sources: ReadonlyMap<string, FieldSource>,
  baseline: SolvedBaseline,
): BlueprintNode | undefined {
  const token = path.at(-1);
  if (token === undefined) return undefined;
  const entries =
    typeof token === 'number'
      ? getItemEntries(template, token)
      : template.childEntries.filter(({ name }) => name === token);
  if (typeof token === 'number')
    return (
      findItemOwner(
        entries,
        ({ node }) => sources.get(sourceSlot(path, node.id, parentSlot)),
        (instance) => baseline.fields.has(instance),
      )?.entry.node ?? entries[0]?.node
    );
  const first = entries[0]?.node;
  const source = first && sources.get(sourceSlot(path, first.id, parentSlot));
  const selected =
    source?.instance === undefined
      ? undefined
      : baseline.fields.get(source.instance)?.template;
  const owner = selected ?? source?.template;
  return entries.find(({ node }) => node.id === owner)?.node ?? first;
}
