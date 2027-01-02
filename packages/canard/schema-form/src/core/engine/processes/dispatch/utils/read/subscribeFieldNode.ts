import { NOOP_FUNCTION } from '@winglet/common-utils/constant';

import type { Fn } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../structures/record';
import type { FieldNodeListener } from '../../types/listener';

/** Annotates the lazily created `listeners`; an argument-less `new Map()` would be `Map<any, any>`. */
type Listeners = Map<unknown, Set<FieldNodeListener>>;

/**
 * Subscribe to future deliveries for one occurrence.
 * @param node - Occurrence whose events are observed
 * @param listener - Called once for a merged event in each wave
 * @returns Cleanup of this registration, which takes effect even during an active wave; a node that left registers
 * nothing, since it receives no further event
 */
export const subscribeFieldNode = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  listener: FieldNodeListener,
): Fn => {
  if (node.isDetached || node.isDisposed || node.rootNode.isDisposed)
    return NOOP_FUNCTION;
  const runtime = node.rootNode.runtime;
  const listeners: Listeners = runtime.listeners ?? new Map();
  const subscriptions = listeners.get(node) ?? new Set();
  // A listener registered twice is two registrations, each with its own cleanup.
  const registered: FieldNodeListener = subscriptions.has(listener)
    ? (event) => listener(event)
    : listener;
  subscriptions.add(registered);
  listeners.set(node, subscriptions);
  runtime.listeners = listeners;
  return () => {
    if (!subscriptions.delete(registered)) return;
    if (!subscriptions.size) listeners.delete(node);
  };
};
