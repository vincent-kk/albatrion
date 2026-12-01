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
 * different behavior rows at an item position. Named alternatives keep the same record.
 */
export const bindSelectedTemplate = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  template: BlueprintNode,
  isArrayItem: boolean,
): boolean => {
  if (node.blueprintNode === template) return true;
  const behavior = selectBehavior(template, isArrayItem);
  if (
    !behavior ||
    (isArrayItem &&
      behavior !== selectBehavior(node.blueprintNode, isArrayItem))
  )
    return false;
  if (behavior !== selectBehavior(node.blueprintNode, isArrayItem))
    node.behavior = behavior;
  node.__blueprintNode__ = template;
  clearFieldNodeMemos(node);
  return true;
};
