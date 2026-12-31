import { isTreeRecord } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Add the nodes that showed errors at the last delivery and lost them since, by an earlier input of the same batch. They have not heard of it.
 * @param runtime - The root's runtime.
 * @param nodes - Gains those with errors at the values they edit.
 * @param unboundNodes - Gains those with errors at places without a field.
 */
export const addUndeliveredNodes = <Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
  nodes: Set<Self>,
  unboundNodes: Set<Self>,
): void => {
  if (!runtime.issueChanges) return;
  const { ownErrors, unboundErrors } = runtime.issueChanges;
  for (const [node, errors] of ownErrors)
    if (errors.length && isTreeRecord<Self>(node, runtime)) nodes.add(node);
  for (const [node, errors] of unboundErrors)
    if (errors.length) unboundNodes.add(node);
};
