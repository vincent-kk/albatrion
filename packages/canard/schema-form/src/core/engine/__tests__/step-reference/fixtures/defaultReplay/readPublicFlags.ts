/** A node as the flag reading walks it: its path, its public flags and its children. */
interface FlagNode {
  readonly path: string;
  readonly isVisible: boolean;
  readonly isPresent: boolean;
  readonly isReadOnly: boolean;
  readonly isDisabled: boolean;
  readonly children: readonly FlagNode[] | null | undefined;
}

/**
 * Read every public flag of every node in the tree, in preorder. A consumer reads these booleans from the node.
 * @param root - The form's root node
 * @returns Per node: path, isVisible, isPresent, isReadOnly, isDisabled
 */
export function readPublicFlags(root: FlagNode): (readonly [string, boolean, boolean, boolean, boolean])[] {
  const rows: (readonly [string, boolean, boolean, boolean, boolean])[] = [];
  const visit = (node: FlagNode) => {
    rows.push([node.path, node.isVisible, node.isPresent, node.isReadOnly, node.isDisabled]);
    for (const child of node.children ?? []) visit(child);
  };
  visit(root);
  return rows;
}
