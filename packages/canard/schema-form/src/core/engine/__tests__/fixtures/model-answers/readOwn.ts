import { isArray } from '@winglet/common-utils/filter';

import type { FieldNode } from '@/schema-form/core/surface';

/** Spell an own value as the answers do. */
function spell(value: unknown): unknown {
  if (value === undefined) return '~';
  if (isArray(value)) return [value.length];
  return typeof value === 'object' && value !== null ? {} : value;
}

/** Read every live field by address. */
export function readOwn(root: FieldNode): Record<string, unknown> {
  const own: Record<string, unknown> = {};
  const visit = (node: FieldNode): void => {
    for (const child of node.children ?? []) {
      own[child.path] = spell(child.value);
      visit(child);
    }
  };
  visit(root);
  return own;
}
