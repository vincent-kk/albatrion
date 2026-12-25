import type { Fn } from '@aileron/declare';

import { FormErrorCode, SchemaFormError } from '../../../../../../../errors';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { FEEDBACK_LIMIT } from '../../../constants/feedbackLimit';
import { captureChainError } from '../captureChainError';
import { resolveFieldNodeChainRoot } from '../resolveFieldNodeChainRoot';

/**
 * Call an observer of the whole form, unless its observers are already nested up to the feedback limit. Once they are,
 * none is called until the outermost entry ends (`releaseObserverLimit`): a level that returns could otherwise nest as
 * deep again with each further write, so the calls would double with every level.
 * @param root - Root that owns the current chain
 * @param passed - Receives every runtime the chain passes through, when the observer rebuilds the form
 * @param name - The observer as the consumer knows it, for the report of the limit
 * @param call - Calls the observer
 * @returns The root that owns the chain afterwards; an observer failure and an exhausted limit are collected, not thrown
 */
export const callObserver = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  passed: Set<Self['runtime']>,
  name: 'onChange' | 'onStateChange',
  call: Fn,
): Self => {
  const runtime = root.runtime;
  if (runtime.isObserverLimitReached) return root;
  if ((runtime.onChangeBudget ?? 0) >= FEEDBACK_LIMIT) {
    runtime.isObserverLimitReached = true;
    const error = new SchemaFormError(
      FormErrorCode.FeedbackLimitExceeded,
      `${name} nesting exceeded ${FEEDBACK_LIMIT} callbacks`,
    );
    captureChainError(resolveFieldNodeChainRoot(root).runtime, error);
    return root;
  }
  runtime.onChangeBudget = (runtime.onChangeBudget ?? 0) + 1;
  let active = root;
  try {
    call();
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
