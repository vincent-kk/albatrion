import type { FieldPath } from '../../../types/address';
import type { OriginalLayout } from '../../../types/originalLayout';

/**
 * Replace the positional correspondence of one subtree in a persistent layout.
 * @param layout - Alignment at the current ancestor.
 * @param path - Remaining typed address of the changed subtree.
 * @param replacement - New alignment, or absence when the load data determines it.
 * @returns Updated alignment, sharing all unaffected branches.
 */
export function replaceOriginalLayout(
  layout: OriginalLayout | undefined,
  path: FieldPath,
  replacement: OriginalLayout | undefined,
): OriginalLayout | undefined {
  if (!path.length) return replacement;
  const [token, ...rest] = path;
  const previous = layout?.children?.get(token);
  const next = replaceOriginalLayout(previous, rest, replacement);
  if (previous === next) return layout;
  const children = new Map(layout?.children);
  if (next === undefined) children.delete(token);
  else children.set(token, next);
  if (!children.size && layout?.items === undefined) return undefined;
  return { items: layout?.items, children };
}
