import { hasOwnProperty } from '@winglet/common-utils/lib';


import {
  FieldNodeEventType,
  accumulateGlobalStateDeltas,
  publishGlobalStateDeltas,
} from '../../../../../../structures/record';
import type {
  FieldNodeRecord,
  Publication,
} from '../../../../../../structures/record';

/**
 * Accumulate global-state deltas for the departing and load sources and expose the visitor the commit uses for the four global sources.
 * The visitor adds a node's state keys to the global counts when no state existed before, so `visit` must be called only for nodes
 * from the four global sources (`departing`, `enteredNodes`, `changedNodes`, `loadNodes`); `queuePublishedChanges` assembles the visit order and
 * never passes an additional candidate to it.
 * @param context - Final shape facts, including revived perished candidates
 * @returns Departing/load sources, the global-source visitor and the delta publication
 */
export const collectGlobalStateDeltas = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
) => {
  const runtime = context.root.runtime;
  const hadGlobalState = runtime.globalStateCounts.size > 0;
  const deltas = new Map<string, number>();
  const departing = new Set<Self>();
  const pending = [...context.exitedNodes];
  while (pending.length) {
    const node = pending.pop();
    if (!node || departing.has(node)) continue;
    departing.add(node);
    // A virtual group's children project its host's constituents, which leave on their own.
    for (const child of node.children ?? [])
      if (child.__parent__ === node) pending.push(child);
  }
  const loadNodes = new Set<Self>();
  const loading = [...context.loadScopes];
  while (loading.length) {
    const node = loading.pop();
    if (!node || node.isDetached || loadNodes.has(node)) continue;
    loadNodes.add(node);
    for (const child of node.children ?? []) loading.push(child);
  }
  return {
    departing,
    loadNodes,
    visit(node: Self): void {
      const isStateChanged = !!(
        node.__deliveryChanges__ & FieldNodeEventType.UpdateState
      );
      const previousState = isStateChanged
        ? (node.__deliveryPreviousState__ ?? node.__state__)
        : node.__state__;
      // A node that was never delivered counts only once a patch has counted it (`countStateChange`).
      const isCounted = node.__isDeliveryInitialized__ || isStateChanged;
      if (departing.size && departing.has(node)) {
        if (isCounted) accumulateGlobalStateDeltas(deltas, previousState, {});
        if (node.isDetached) return;
      }
      if (node.isDetached) return;
      if (context.enteredNodes.size && context.enteredNodes.has(node)) {
        accumulateGlobalStateDeltas(
          deltas,
          isCounted ? previousState : {},
          node.__state__,
        );
        return;
      }
      if (!hadGlobalState) {
        for (const key in node.__state__)
          if (hasOwnProperty(node.__state__, key) && node.__state__[key])
            deltas.set(key, (deltas.get(key) ?? 0) + 1);
        return;
      }
      const previous = previousState;
      if (previous !== node.__state__)
        accumulateGlobalStateDeltas(deltas, previous, node.__state__);
    },
    finish(): void {
      publishGlobalStateDeltas(context.root, deltas);
    },
  };
};
