import type { FieldNode } from '@/schema-form/core/surface';

/**
 * List the installed item positions that break the rule for vacant items: a non-nullable leaf item whose source is
 * absent or null has no value, is no misfit and leaves its position in the array undefined.
 * @param root - Root of a mounted public tree; only live nodes reachable through `children` are read
 * @returns Paths of the positions of branch arrays that break it, in document order
 */
export const listUnreadableVacancyPaths = (root: FieldNode): string[] => {
  const paths: string[] = [];
  const visit = (node: FieldNode): void => {
    const parent = node.parentNode;
    if (
      parent?.type === 'array' &&
      parent.strategy === 'branch' &&
      Array.isArray(parent.value) &&
      Number(node.name) < parent.value.length &&
      !node.isNullable &&
      LEAF_TYPES.includes(node.type) &&
      (node.source === undefined || node.source === null) &&
      (node.value !== undefined ||
        node.isMisfit ||
        parent.value[Number(node.name)] !== undefined)
    )
      paths.push(node.path);
    for (const child of node.children ?? []) visit(child);
  };
  visit(root);
  return paths;
};

/** Node types whose items hold no children. */
const LEAF_TYPES: readonly string[] = ['string', 'number', 'boolean', 'union'];
