import { type FieldNode } from '../../../index';

export const nestedLists = (levels: number, innermost: unknown[] = []): unknown[] => {
  let value = innermost;
  for (let level = 1; level < levels; level++) value = [value];
  return value;
};

export const deepestDepth = (root: FieldNode): number => {
  let deepest = 0;
  root.visitSubtree((node) => {
    deepest = Math.max(deepest, node.depth);
  });
  return deepest;
};

export const recursiveListDefinitions = {
  list: { type: 'array', items: { $ref: '#/$defs/list' } },
} as const;
