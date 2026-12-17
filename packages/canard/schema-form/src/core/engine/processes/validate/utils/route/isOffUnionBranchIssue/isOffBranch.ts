import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { readBoundFragments } from './readBoundFragments';

/** A fragment location ending in a union branch: the union's location and the decimal index. */
const BRANCH = /^(.*)\/(?:oneOf|anyOf)\/(\d+)$/;

/**
 * Report whether a fragment is a union branch that is not committed while another branch of
 * the same union is, both judged at the union's host.
 * @param fragment - Candidate ancestor fragment.
 * @param host - Concrete occurrence of the branch's host.
 * @param fragments - The blueprint's fragment table.
 * @param isActive - Committed branch evidence.
 * @returns True for an off union branch.
 */
export const isOffBranch = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  host: Self,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const match = BRANCH.exec(fragment.schemaPath);
  if (!match) return false;
  const bound = readBoundFragments(host, fragments);
  const copies = bound.filter((copy) => copy.schemaPath === fragment.schemaPath);
  if (!copies.length || copies.some((copy) => isActive(copy, host)))
    return false;
  return bound.some((sibling) => {
    const other = BRANCH.exec(sibling.schemaPath);
    return (
      other !== null &&
      other[1] === match[1] &&
      other[2] !== match[2] &&
      isActive(sibling, host)
    );
  });
};
