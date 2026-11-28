import type { SchemaFragment } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';
import { findFragmentHost } from './findFragmentHost';
import { readBoundFragments } from './readBoundFragments';
import type { RouteIndex } from './routeIndex';

/** A fragment location ending in a union branch: the union's location and the decimal index. */
const BRANCH = /^(.*)\/(?:oneOf|anyOf)\/(\d+)$/;

/**
 * Decide the base clause of a closed base at its base host: fragments with the base's location
 * are bound there, none is committed, and each lies, in the fragment tree, under a `oneOf/<i>`
 * or `anyOf/<i>` fragment that is not committed while a fragment of another branch of the same
 * union is committed at the union's host. A copy uncommitted only because a `then`/`else` was
 * not taken has no such ancestor and decides nothing.
 * @param location - Canonical pointer of the base object.
 * @param host - The base host occurrence.
 * @param index - The blueprint's routing index, for fragment parents.
 * @param fragments - The blueprint's fragment table, indexed by fragment id.
 * @param isActive - Committed branch evidence for a fragment at an occurrence.
 * @returns True when every bound copy of the base lies under an off branch.
 */
export const isBaseOff = <Self extends FieldNodeRecord<Self>>(
  location: string,
  host: Self,
  index: RouteIndex,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const copies = readBoundFragments(host, fragments).filter(
    (fragment) => fragment.schemaPath === location,
  );
  if (!copies.length || copies.some((copy) => isActive(copy, host)))
    return false;
  return copies.every((copy) => {
    for (
      let parents = index.parents.get(copy.id);
      parents?.length === 1;
      parents = index.parents.get(parents[0])
    ) {
      const ancestor = fragments[parents[0]];
      if (isOffBranch(ancestor, host, fragments, isActive)) return true;
    }
    return false;
  });
};

/**
 * Report whether a fragment is a union branch that is not committed while another branch of
 * the same union is, both judged at the union's host.
 * @param fragment - Candidate ancestor fragment.
 * @param node - Occurrence below or at the fragment's host.
 * @param fragments - The blueprint's fragment table.
 * @param isActive - Committed branch evidence.
 * @returns True for an off union branch.
 */
const isOffBranch = <Self extends FieldNodeRecord<Self>>(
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
