import { selectBehavior } from '../../../../behaviors';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';
import { clearFieldNodeMemos } from './clearFieldNodeMemos';

/**
 * Keep a surviving record on the alternative its lifetime's solution selected.
 * @param node - Record of a lifetime live in both readings
 * @param template - Template of the alternative the new reading selected
 * @param isArrayItem - Whether the solved address is an array position
 * @returns Whether the record now denotes that template; false when the two templates select
 * different behavior rows, so the caller replaces the record
 */
export const bindSelectedTemplate = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  template: BlueprintNode,
  isArrayItem: boolean,
): boolean => {
  if (node.blueprintNode === template) return true;
  if (
    selectBehavior(template, isArrayItem) !==
    selectBehavior(node.blueprintNode, isArrayItem)
  )
    return false;
  node.__blueprintNode__ = template;
  clearFieldNodeMemos(node);
  return true;
};
