import { primitiveArrayEqual } from '@winglet/common-utils/array';

import type { FieldNodeRecord, HeldVerdict } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { updateFieldNodeGlobalErrors } from '../route/updateFieldNodeGlobalErrors';

/**
 * Make the latest verdict the list of the form.
 * @param root - The form. An equal list stays the same object.
 * @param verdict - What the form keeps.
 * @param issues - The list as the validator gave it, which serves where it holds the same objects.
 * @returns Whether the list is another one than before. The first one is, even an empty one: `onValidate` hears by it that a form is valid.
 */
export const publishLatestIssues = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  { latestIssues }: HeldVerdict,
  issues: readonly ValidationIssue[] = [],
): boolean => {
  const { runtime } = root;
  const shown = latestIssues.map((issue) => issue.shownIssue);
  const { routedValidationErrors: former } = runtime;
  if (former && primitiveArrayEqual(former, shown)) return false;
  runtime.routedValidationErrors = primitiveArrayEqual(issues, shown)
    ? issues
    : shown;
  updateFieldNodeGlobalErrors(root);
  return true;
};
