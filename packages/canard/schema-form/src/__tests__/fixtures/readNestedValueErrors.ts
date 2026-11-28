/**
 * Read the pending FieldNode member without requiring its declaration.
 * @param node - A mounted field node.
 * @returns The node's nested issue list when the member exists.
 */
export const readNestedValueErrors = (node: object): unknown =>
  Reflect.get(node, 'nestedValueErrors');
