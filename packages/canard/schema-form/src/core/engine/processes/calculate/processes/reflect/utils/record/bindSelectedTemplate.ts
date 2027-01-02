import { captureControlledPropertyBaseline, selectBehavior } from '../../../../../../structures/record';
import type { BlueprintNode } from '../../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../../structures/record';
import type { NodeStrategy } from '../../../../../../foundations/types/strategy';
import { clearFieldNodeMemos } from './clearFieldNodeMemos';

/**
 * Keep a surviving record on the alternative its lifetime's solution selected. Whether the field allows null can change where its
 * schema shows nothing, because an inferred null is not published, so it is an event of its own.
 * @param node - Record of a lifetime live in both readings
 * @param template - Template of the alternative the new reading selected
 * @param strategy - Strategy selected at the solved endpoint
 * @throws Error when the selected template has no behavior row
 */
export const bindSelectedTemplate = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  template: BlueprintNode,
  strategy: NodeStrategy,
): void => {
  if (node.blueprintNode === template && node.behavior.strategy === strategy)
    return;
  const behavior = selectBehavior(template, strategy);
  if (!behavior)
    throw new Error(`Missing behavior for ${template.kind}/${strategy}`);
  if (node.blueprintNode.isNullable !== template.isNullable)
    captureControlledPropertyBaseline(node, node.runtime.misfitPaths.has(node.path));
  if (node.behavior !== behavior) node.__behavior__ = behavior;
  node.__blueprintNode__ = template;
  clearFieldNodeMemos(node);
};
