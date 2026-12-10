import type { FieldNode } from '@/schema-form/core/surface';

export const requireNode = (root: FieldNode, path: string): FieldNode => {
  const node = root.find(path);
  if (!node) throw new Error(`Missing test node ${path}`);
  return node;
};
