import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * Read the fragments bound at one occurrence: those of its template's declarations and of the
 * referring edge's declarations, which a reused template keeps on its parent.
 * @param node - Occurrence whose bound fragments are read.
 * @param fragments - The blueprint's fragment table, indexed by fragment id.
 * @returns Each bound fragment once, in declaration order.
 */
export const readBoundFragments = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  fragments: readonly SchemaFragment[],
): SchemaFragment[] => {
  const bound: SchemaFragment[] = [];
  const add = (fragmentId: number) => {
    const fragment = fragments[fragmentId];
    if (!bound.includes(fragment)) bound.push(fragment);
  };
  for (const declaration of node.blueprintNode.declarations)
    add(declaration.fragmentId);
  for (const entry of node.__parent__?.blueprintNode.childEntries ?? [])
    if (entry.name === node.name && entry.node === node.blueprintNode)
      for (const declaration of entry.declarations) add(declaration.fragmentId);
  return bound;
};
