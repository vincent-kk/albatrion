import {
  VALIDATION_DESTINATION_UNBOUND,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import type {
  FieldNodeRecord,
  HeldIssue,
  HeldVerdict,
} from '../../../../structures/record';
import { VALIDATION_DESTINATION_MISSING_FINAL } from '../../constants/validationDestination';
import { createUnionBranchActivity } from '../route/createUnionBranchActivity';
import { isOffUnionBranchIssue } from '../route/isOffUnionBranchIssue';
import { readIssueOwner } from './collectShownIssues/readIssueOwner';
import { endVerdict } from './endVerdict';
import { walkVerdict } from './walkVerdict';

/** The issues that each node shows, in their order. */
export interface ShownIssues<Self> {
  /** At values that the node edits. */
  readonly ownIssues: ReadonlyMap<Self, readonly HeldIssue[]>;
  /** At places below the node that have no field. */
  readonly unboundIssues: ReadonlyMap<Self, readonly HeldIssue[]>;
  /** The nodes with a place that a validation was asked for, itself or one above, as far as something is kept there. */
  readonly judgedNodes: ReadonlySet<Self>;
}

/**
 * Give every issue to the node that edits its place. What a node shows follows from the verdict, the places it was asked for and the
 * tree alone, so nothing of what was shown before is read. The verdict of a place that some node edited at the last look and nobody
 * edits now has ended, and so has that of one that nobody edited then and some node edits now.
 * @param root - The form.
 * @param verdict - What the form keeps. The verdicts that have ended are marked (`endVerdict`).
 */
export const collectShownIssues = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  { root: rootPlace, effectiveIssues, latestIssues }: HeldVerdict,
): ShownIssues<Self> => {
  const ownIssues = new Map<Self, HeldIssue[]>();
  const unboundIssues = new Map<Self, HeldIssue[]>();
  const judgedNodes = new Set<Self>();
  const editedIssues = new Set<HeldIssue>();
  const { blueprint } = root.runtime;
  const isActive = createUnionBranchActivity(root);
  walkVerdict(root, rootPlace, {
    onJudgedNode: (node) => judgedNodes.add(node),
    onIssue: (issue, { node, kind }) => {
      editedIssues.add(issue);
      if (issue.hasEditor === false) endVerdict([issue]);
      if (!issue.isEffective) return;
      const isUnbound = kind === VALIDATION_DESTINATION_UNBOUND;
      const owner = isUnbound ? node : readIssueOwner(issue, node);
      if (!judgedNodes.has(owner)) return;
      const isMissing =
        isUnbound || kind === VALIDATION_DESTINATION_MISSING_FINAL;
      const { shownIssue } = issue;
      if (isOffUnionBranchIssue(shownIssue, node, blueprint, isActive, isMissing))
        return;
      const lists = isUnbound ? unboundIssues : ownIssues;
      const list = lists.get(owner);
      if (list) list.push(issue);
      else lists.set(owner, [issue]);
    },
  });
  for (const issues of [effectiveIssues, latestIssues])
    for (const issue of issues) {
      const hasEditor = editedIssues.has(issue);
      if (issue.hasEditor && !hasEditor) endVerdict([issue]);
      issue.hasEditor = hasEditor;
    }
  for (const lists of [ownIssues, unboundIssues])
    for (const list of lists.values())
      list.sort((left, right) => left.effectiveIndex - right.effectiveIndex);
  return { ownIssues, unboundIssues, judgedNodes };
};
