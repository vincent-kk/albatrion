import { FormErrorCode, SchemaFormError } from '../../../../../../../errors';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { FEEDBACK_LIMIT } from '../../../constants/feedbackLimit';
import { captureChainError } from '../captureChainError';
import { resolveFieldNodeChainRoot } from '../resolveFieldNodeChainRoot';

/**
 * Hand the form's new output to its change observer, if it has one, unless observers are already nested up to the feedback limit.
 * @param root - Root that owns the ending chain
 * @param passed - Receives every runtime the chain passes through, when the observer rebuilds the form
 * @returns The root that owns the chain afterwards; an observer failure and an exhausted limit are collected, not thrown
 */
export const notifyOutputChange = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  passed: Set<Self['runtime']>,
): Self => {
  const runtime = root.runtime;
  if (!runtime.onChange) return root;
  if ((runtime.onChangeBudget ?? 0) >= FEEDBACK_LIMIT) {
    const error = new SchemaFormError(
      FormErrorCode.FeedbackLimitExceeded,
      `onChange nesting exceeded ${FEEDBACK_LIMIT} callbacks`,
    );
    captureChainError(resolveFieldNodeChainRoot(root).runtime, error);
    return root;
  }
  runtime.onChangeBudget = (runtime.onChangeBudget ?? 0) + 1;
  let active = root;
  try {
    runtime.onChange(root.__outputValue__);
  } catch (error) {
    captureChainError(resolveFieldNodeChainRoot(root).runtime, error);
  } finally {
    const raised = new Set<Self['runtime']>();
    active = resolveFieldNodeChainRoot(root, raised);
    for (const owner of raised) {
      owner.onChangeBudget = (owner.onChangeBudget ?? 1) - 1;
      passed.add(owner);
    }
  }
  return active;
};
