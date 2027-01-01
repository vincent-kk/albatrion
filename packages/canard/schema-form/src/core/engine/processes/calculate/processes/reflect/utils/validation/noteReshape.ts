import type { FieldNodeRecord } from '../../../../../../structures/record';
import type { Reading } from '../../../../structures/contract/types/calculator';
import { hasHeldIssues } from './hasHeldIssues';
import { openIssueChanges } from './openIssueChanges';
import { readListLength } from './readListLength';

/**
 * Note what a reading that is being installed does to the shape of the form, on which it depends who shows an issue: a node came, holds
 * its value another way, has other fields or declarations, or a list has another length. Only the last matters while the form keeps no issue,
 * because the places of the items that are gone were judged as well.
 * @param node - The record.
 * @param reading - What is installed.
 * @param previous - What was installed before; undefined for a record that enters.
 */
export function noteReshape<Self extends FieldNodeRecord<Self>>(node: Self, reading: Reading, previous: Reading | undefined): void {
  const { runtime } = node.rootNode;
  if (!runtime.verdict) return;
  const isResized = readListLength(previous) !== readListLength(reading);
  if (isResized) openIssueChanges(runtime).resizedNodes.add(node);
  if (!hasHeldIssues(runtime.verdict)) return;
  if (
    !isResized &&
    previous?.strategy === reading.strategy &&
    previous.childRefs === reading.childRefs &&
    previous.selections === reading.selections &&
    previous.edge === reading.edge &&
    previous.typedEdge === reading.typedEdge &&
    previous.placeTypes === reading.placeTypes
  )
    return;
  openIssueChanges(runtime).isReshaped = true;
}
