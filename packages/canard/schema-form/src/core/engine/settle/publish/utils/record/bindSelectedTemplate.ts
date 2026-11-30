import { selectBehavior } from '../../../../behaviors';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';
import { clearFieldNodeMemos } from './clearFieldNodeMemos';

/**
 * Keep a surviving record on the alternative its lifetime's solution selected.
 * @param node - Record of a lifetime live in both readings
 * @param template - Template of the alternative the new reading selected
 * @returns Whether the record now denotes that template; false when the two templates select
 * different behavior rows, so the caller replaces the record
 */
export const bindSelectedTemplate = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  template: BlueprintNode,
): boolean => {
  if (node.blueprintNode === template) return true;
  const isArrayItem = node.__parent__?.behavior.type === 'array';
  if (
    selectBehavior(template, isArrayItem) !==
    selectBehavior(node.blueprintNode, isArrayItem)
  )
    return false;
  node.__blueprintNode__ = template;
  node.__schemaType__ = template.schemaType;
  node.__isNullable__ = template.isNullable;
  clearFieldNodeMemos(node);
  return true;
};
