import { isTreeRecord } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Correct which nodes lose errors by what they showed at the last delivery. An earlier input of the same batch can have taken errors away,
 * which nobody has heard of, or have shown some, which nobody has heard of either.
 * @param runtime - The root's runtime.
 * @param nodes - Those that lose errors at the values they edit; becomes those that showed some.
 * @param unboundNodes - The same for errors at places without a field.
 */
export const matchLastDelivery = <Self extends FieldNodeRecord<Self>>(
  runtime: Self['runtime'],
  nodes: Set<Self>,
  unboundNodes: Set<Self>,
): void => {
  if (!runtime.issueChanges) return;
  const { ownErrors, unboundErrors } = runtime.issueChanges;
  for (const [node, errors] of ownErrors) {
    if (!isTreeRecord<Self>(node, runtime)) continue;
    if (errors.length) nodes.add(node);
    else nodes.delete(node);
  }
  for (const [node, errors] of unboundErrors)
    if (errors.length) unboundNodes.add(node);
    else unboundNodes.delete(node);
};
