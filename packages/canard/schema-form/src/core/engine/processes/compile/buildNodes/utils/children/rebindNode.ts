import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';
import { copyNode } from './copyNode';
import { deferNodeChildren } from './deferNodeChildren';

/**
 * Make a published template again for declarations that stand under other conditions or in another order. Its children
 * are built when a reader asks for them, from what the given declarations carry, and shared with every use whose
 * declarations come out the same.
 * @param context - Tables of the published blueprint; gains the template.
 * @param node - The template to make again.
 * @param declarations - Its declarations with the gates their children inherit and the ranks that order them.
 * @param populate - Constructor that fills one draft layout.
 * @returns The new template, with a deferred child layout.
 */
export function rebindNode(
  context: AnalysisContext,
  node: MutableNode,
  declarations: readonly PropertyDeclaration[],
  populate: (draft: MutableNode) => void,
): MutableNode {
  const rebound = copyNode(context, node, declarations);
  deferNodeChildren(context, rebound, populate);
  return rebound;
}
