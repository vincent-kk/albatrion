import { NOOP_FUNCTION } from '@winglet/common-utils/constant';

import type { Fn } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../structures/record';
import type { InactiveValueResolver } from '../../../../foundations/types/controls';

/** Annotates the lazily created `inactiveListeners`; an argument-less `new Map()` would be `Map<any, any>`. */
type InactiveListeners = Map<unknown, Set<InactiveValueResolver<unknown>>>;

/**
 * Register a synchronous retained-value resolver for one public node lifetime.
 * @param node - Instance whose normal retained gate exit is observed
 * @param listener - Previous-commit resolver; undefined permits declaration fallback
 * @returns Idempotent cleanup; disposed trees accept no registrations
 */
export const onInactiveFieldNode = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  listener: InactiveValueResolver<unknown>,
): Fn => {
  if (node.isDisposed || node.rootNode.isDisposed) return NOOP_FUNCTION;
  const runtime = node.runtime;
  const listeners: InactiveListeners = (runtime.inactiveListeners ??=
    new Map());
  const subscriptions = listeners.get(node) ?? new Set();
  subscriptions.add(listener);
  listeners.set(node, subscriptions);
  return () => {
    subscriptions.delete(listener);
    if (!subscriptions.size && listeners.get(node) === subscriptions)
      listeners.delete(node);
  };
};
