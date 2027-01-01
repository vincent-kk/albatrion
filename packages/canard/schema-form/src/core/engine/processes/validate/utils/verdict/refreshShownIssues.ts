import { isArray } from '@winglet/common-utils/filter';

import { isCanonicalArrayIndex } from '../../../../foundations/utils/paths/isCanonicalArrayIndex';
import type { FieldNodeRecord, VerdictPlace } from '../../../../structures/record';
import { collectShownIssues } from './collectShownIssues';
import { dropEndedIssues } from './dropEndedIssues';
import { endVerdict } from './endVerdict';
import { findVerdictPlace } from './findVerdictPlace';
import { listHeldIssues } from './listHeldIssues';
import { publishLatestIssues } from './publishLatestIssues';
import { replaceShownLists } from './refreshShownIssues/replaceShownLists';

/**
 * Find anew what every node shows after the form changed its shape without a validation. The verdicts end that `collectShownIssues`
 * names, and the places past the end of a list that got another length are forgotten.
 * @param root - The form, with its final tree. Nothing happens before the first validation or while the shape stays.
 */
export const refreshShownIssues = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): void => {
  const { runtime } = root;
  const { verdict, issueChanges } = runtime;
  if (!verdict || !issueChanges) return;
  const { resizedNodes, ownErrors, unboundErrors } = issueChanges;
  for (const node of resizedNodes) {
    const place = !node.isDetached && findVerdictPlace(verdict.root, node.path);
    if (place) dropItemsPastEnd(node, place);
  }
  resizedNodes.clear();
  if (!issueChanges.isReshaped) return;
  issueChanges.isReshaped = false;
  const { ownIssues, unboundIssues } = collectShownIssues(root, verdict);
  dropEndedIssues(verdict);
  publishLatestIssues(root, verdict);
  replaceShownLists(
    (runtime.validationErrors ??= new Map()),
    ownIssues,
    ownErrors,
  );
  replaceShownLists(
    (runtime.unboundValidationErrors ??= new Map()),
    unboundIssues,
    unboundErrors,
  );
};

/** Forget the places of a list that have no item. A value of another kind has no items, whatever its names are. */
const dropItemsPastEnd = <Self extends FieldNodeRecord<Self>>(
  { __itemCount__: itemCount, __childrenByName__: fields, source }: Self,
  { children }: VerdictPlace,
): void => {
  if (!isArray(source) && (fields === null || source != null)) return;
  // A list that one input edits whole has no item nodes, and its length all the same.
  const length = isArray(source) ? source.length : itemCount;
  for (const [name, item] of children)
    if (isCanonicalArrayIndex(name) && Number(name) >= length) {
      endVerdict(listHeldIssues(item));
      children.delete(name);
    }
};
