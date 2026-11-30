import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { sourceSlot } from './sourceSlot';

/**
 * Resolve a child template and prefer its currently live or retained binding.
 * @param template - Parent template with the admitted candidate list
 * @param path - Complete child address of a named or positioned binding
 * @param parentSlot - Owned array/object slot
 * @param sources - Installed sources at this step
 * @param baseline - Completed solution of the step before its earliest write
 * @returns One blueprint candidate or absence for an untemplated child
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
  const next = entries.find(({ node }) => {
    const source = sources.get(sourceSlot(path, node.id, parentSlot));
    return (
      source?.instance !== undefined && baseline.fields.has(source.instance)
    );
  });
  return next?.node ?? entries[0]?.node;
}
