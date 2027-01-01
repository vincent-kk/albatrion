import type { FieldNode } from '@/schema-form/core/surface';

/** Write an object by the order of its names and an absent value by a sign of its own, so that equal content is equal text. */
const byContent = (_: string, value: unknown): unknown => {
  if (value === undefined) return '~';
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([left], [right]) => (left < right ? -1 : 1)));
};

/**
 * Read what every node of a form shows: its type, its value, whether it reads its source and its schema.
 * @param root - The form.
 * @returns The output of the form, then one line for each node. Forms that show the same give equal lines, whatever order the
 *   names in a schema have.
 */
export function readEveryNode(root: FieldNode): readonly string[] {
  const list = (node: FieldNode): string[] => [
    `${node.path} ${JSON.stringify([node.type, node.value, node.isMisfit, node.jsonSchema], byContent)}`,
    ...(node.children ?? []).flatMap((child) => list(child as FieldNode)),
  ];
  return [String(JSON.stringify(root.outputValue, byContent)), ...list(root)];
}
