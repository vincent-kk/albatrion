import type { FieldNodeRecord } from '../../../../../../structures/record';
import type { Reading } from '../../../../structures/contract/types/calculator';
import { openIssueChanges } from './openIssueChanges';

/**
 * Note what a reading that is being installed does to the shape of the form, on which it depends who shows an issue: a node came, holds
 * its value another way, has other fields, items or declarations. Nothing is noted while the form keeps no issue.
 * @param node - The record.
 * @param reading - What is installed.
 * @param previous - What was installed before; undefined for a record that enters.
 */
export function noteReshape<Self extends FieldNodeRecord<Self>>(node: Self, reading: Reading, previous: Reading | undefined): void {
  const { runtime } = node.rootNode;
  const { verdict } = runtime;
  if (!verdict?.effectiveIssues.length && !verdict?.latestIssues.length) return;
  const isResized = previous !== undefined && previous.itemCount !== reading.itemCount;
  if (
    !isResized &&
    previous?.strategy === reading.strategy &&
    previous.childRefs === reading.childRefs &&
    previous.selections === reading.selections &&
    previous.edge === reading.edge &&
    previous.typedEdge === reading.typedEdge
  )
    return;
  const changes = openIssueChanges(runtime);
  changes.isReshaped = true;
  if (isResized) changes.resizedNodes.add(node);
}
