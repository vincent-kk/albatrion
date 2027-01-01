import { isCanonicalArrayIndex } from '../../../../../foundations/utils/paths/isCanonicalArrayIndex';
import { type BlueprintNode, getDeclaredChildNames } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { listAddressTemplates } from './definesChild/listAddressTemplates';

/**
 * Tell whether the blueprint gives a child at the first address without a live one. An address can have a node for its names and one
 * for its rows, so all of them are asked: the one that shows does not know the children of the other.
 * @param node - The branch that the walk reached.
 * @param key - Decoded segment with no live child below that branch.
 * @returns Whether some declaration gives a child there, applied or not. No live entry is prepared.
 */
export const definesChild = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  key: string,
): boolean =>
  givesChild(node.blueprintNode, key) ||
  listAddressTemplates(node).some((template) => givesChild(template, key));

/** Tell whether a template names a child or has a row at a position. */
const givesChild = (template: BlueprintNode, key: string): boolean =>
  getDeclaredChildNames(template).has(key) ||
  (isCanonicalArrayIndex(key) &&
    Boolean(
      template.item ||
        template.itemCandidates?.length ||
        template.prefixItems?.[Number(key)] ||
        template.prefixItemCandidates?.[Number(key)]?.length,
    ));
