import type { SchemaFragment } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';
import { findFragmentHost } from './findFragmentHost';
import { readBoundFragments } from './readBoundFragments';

/** A fragment location ending in a union branch: the union's location and the decimal index. */
const BRANCH = /^(.*)\/(?:oneOf|anyOf)\/(\d+)$/;

/**
 * Report whether a fragment is a union branch that is not committed while another branch of
 * the same union is, both judged at the union's host.
 * @param fragment - Candidate ancestor fragment.
 * @param node - Occurrence below or at the fragment's host.
 * @param fragments - The blueprint's fragment table.
 * @param isActive - Committed branch evidence.
 * @returns True for an off union branch.
 */
export const isOffBranch = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  node: Self,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const match = BRANCH.exec(fragment.schemaPath);
  const host = match && findFragmentHost(fragment, node);
  if (!match || !host || isActive(fragment, host)) return false;
  return readBoundFragments(host, fragments).some((sibling) => {
    const other = BRANCH.exec(sibling.schemaPath);
    return (
      other !== null &&
      other[1] === match[1] &&
      other[2] !== match[2] &&
      isActive(sibling, host)
    );
  });
};
