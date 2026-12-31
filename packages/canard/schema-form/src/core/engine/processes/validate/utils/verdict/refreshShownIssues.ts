import { isArray } from '@winglet/common-utils/filter';

import { isCanonicalArrayIndex } from '../../../../foundations/utils/paths/isCanonicalArrayIndex';
import type { FieldNodeRecord, VerdictPlace } from '../../../../structures/record';
import { collectShownIssues } from './collectShownIssues';
import { dropEndedIssues } from './dropEndedIssues';
import { endVerdict } from './endVerdict';
import { listHeldIssues } from './listHeldIssues';
import { openVerdictPlace } from './openVerdictPlace';
import { publishLatestIssues } from './publishLatestIssues';
import { replaceShownLists } from './refreshShownIssues/replaceShownLists';

/**
 * Find anew what every node shows after the form changed its shape without a validation. The verdicts end that `collectShownIssues`
 * names, and those of the items past the end of a list that got another length.
 * @param root - The form, with its final tree. Nothing happens before the first validation or while the shape stays.
 */
export const refreshShownIssues = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): void => {
  const { runtime } = root;
  const { verdict, issueChanges } = runtime;
  if (!verdict || !issueChanges?.isReshaped) return;
  const { resizedNodes, ownErrors, unboundErrors } = issueChanges;
  for (const node of resizedNodes)
    if (!node.isDetached)
      endItemsPastEnd(node, openVerdictPlace(verdict.root, node.path));
  issueChanges.isReshaped = false;
  resizedNodes.clear();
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

/** End the places of a list that have no item. A value of another kind, which the node edits as one, has none of its own. */
const endItemsPastEnd = <Self extends FieldNodeRecord<Self>>(
  { __itemCount__: itemCount, __childrenByName__: fields, source }: Self,
  { children }: VerdictPlace,
): void => {
  if (fields === null && !isArray(source)) return;
  for (const [name, item] of children)
    if (isCanonicalArrayIndex(name) && Number(name) >= itemCount)
      endVerdict(listHeldIssues(item));
};
