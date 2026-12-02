import {
  type RefObject,
  useCallback,
  useRef,
  useSyncExternalStore,
} from 'react';

import { useTruthyConstant, useVersion } from '@winglet/react-utils/hook';

import type { Fn, Optional } from '@aileron/declare';

import {
  BIT_FLAG_00,
  BIT_FLAG_01,
  BIT_MASK_NONE,
} from '@/schema-form/constants/bitmask';
import {
  type FieldNode,
  FieldNodeEventType,
  type FieldNodeInputLifetime,
  readFieldNodeRefreshCause,
} from '@/schema-form/core';

import type { ChildInputOwnership } from '../type';
import { REACTIVE_RERENDERING_EVENTS } from '../type';
import { applyOwnInputRefresh } from '../utils/applyOwnInputRefresh';
import { readFieldInputGeneration } from '../utils/readFieldInputGeneration';

/** Input props, child lists and applied Refresh share one delivery snapshot. */
const INPUT_TRACKING_EVENTS =
  REACTIVE_RERENDERING_EVENTS |
  FieldNodeEventType.UpdateChildren |
  FieldNodeEventType.RequestRefresh;

/** Keep input props and children current while the applied Refresh generation is deferred. */
const INPUT_TRACKING_EVENTS_WITHOUT_REFRESH =
  INPUT_TRACKING_EVENTS & ~FieldNodeEventType.RequestRefresh;

/** Refresh waits while the raw input owns an active IME composition. */
const COMPOSING = BIT_FLAG_00;
/** Mask that clears the composing bit from the refresh deferral state. */
const CLEAR_COMPOSING_MASK = ~COMPOSING;
/** Caller refresh waits while child proxies remain attached. */
const MOUNTED_CHILDREN = BIT_FLAG_01;

/**
 * Controls rendering and composition deferral for field inputs based on FieldNode events.
 *
 * Event Handling:
 * - `REACTIVE_RERENDERING_EVENTS | UpdateChildren`: Re-renders the caller through the shared snapshot
 * - `RequestRefresh`: Tracks the generation the `controlled` declaration selects, deferring replacement until composition ends
 *
 * Usage in FieldInputBridge:
 * - The returned generation keys the input and captures its current value.
 *
 * Design Note:
 * - An own Refresh keeps accepting value emissions while its generation is held for composition.
 * - A container that has drawn child proxies ignores the engine's request.
 * - Layout disconnection ends composition so reconnect can apply missed Refresh
 *   without waiting for a compositionend event from a hidden input.
 * - Each subscription checks the snapshot on attach, including Activity reconnects
 *   after a render with an unchanged revision.
 *
 * @param node - The FieldNode instance to subscribe to for events
 * @param mountedChildren - Count of committed child proxies owned by the input
 * @param controlled - Combined declaration; only `true` stops Refresh from replacing the input
 * @param childValueRevision - Sticky engine revision owned by the selected raw input.
 * @param selectionRef - Committed selection at this input position.
 * @returns Container ref, input key, composition handlers, re-render dispatch, cleanup and own-request check
 */
export const useFieldInputControl = <Node extends FieldNode>(
  node: Node,
  mountedChildren: RefObject<number>,
  controlled?: Optional<boolean>,
  childValueRevision?: ChildInputOwnership,
  selectionRef?: RefObject<FieldNodeInputLifetime | null>,
) => {
  let refreshRevision = readFieldInputGeneration(
    node,
    controlled,
    childValueRevision,
  );
  const generation = useRef(refreshRevision);
  const strategy = node.strategy;
  const generationStrategy = useRef(strategy);

  const [, update] = useVersion();
  const ref = useRef<HTMLDivElement>(null);
  const refreshDeferral = useTruthyConstant(createRefreshDeferral);
  synchronizeMountedChildren(refreshDeferral, mountedChildren.current);
  if (generationStrategy.current !== strategy) {
    refreshDeferral.current = BIT_MASK_NONE;
    generation.current = refreshRevision;
    refreshDeferral.refreshCause = undefined;
    generationStrategy.current = strategy;
  }
  const subscribe = useCallback(
    (onStoreChange: Fn) => {
      synchronizeMountedChildren(refreshDeferral, mountedChildren.current);
      const unsubscribe = node.subscribe((event) => {
        const { type } = event;
        if (type & FieldNodeEventType.RequestRefresh) {
          const cause = readFieldNodeRefreshCause(event);
          const previous = refreshDeferral.refreshCause;
          refreshDeferral.refreshCause =
            previous === undefined || previous?.lifetime === cause?.lifetime
              ? cause
              : null;
        }
        if (
          !(type & INPUT_TRACKING_EVENTS) &&
          (!(
            type &
            (FieldNodeEventType.UpdateError | FieldNodeEventType.UpdateState)
          ) ||
            generation.current ===
              readFieldInputGeneration(node, controlled, childValueRevision))
        )
          return;
        synchronizeMountedChildren(refreshDeferral, mountedChildren.current);
        onStoreChange();
      });
      onStoreChange();
      return unsubscribe;
    },
    [node, mountedChildren, refreshDeferral, controlled, childValueRevision],
  );
  const getRevision = useCallback(() => {
    if (
      refreshDeferral.current !== BIT_MASK_NONE &&
      node.strategy === generationStrategy.current
    )
      return (
        2 * node.revision(INPUT_TRACKING_EVENTS_WITHOUT_REFRESH) +
        generation.current
      );
    return readFieldInputGeneration(
      node,
      controlled,
      childValueRevision,
      INPUT_TRACKING_EVENTS_WITHOUT_REFRESH,
    );
  }, [node, refreshDeferral, controlled, childValueRevision]);
  if (
    refreshDeferral.current === BIT_MASK_NONE &&
    generation.current !== refreshRevision &&
    childValueRevision?.engineRefreshRevision !== undefined
  ) {
    childValueRevision.engineRefreshRevision = undefined;
    refreshRevision = readFieldInputGeneration(node, controlled);
  }
  useSyncExternalStore(subscribe, getRevision, getRevision);
  if (refreshDeferral.current === BIT_MASK_NONE) {
    const cause = refreshDeferral.refreshCause;
    if (
      cause &&
      cause.lifetime === selectionRef?.current &&
      generation.current !== refreshRevision &&
      node.revision(FieldNodeEventType.RequestRefresh) === cause.revision
    )
      applyOwnInputRefresh(generation, refreshRevision);
    else generation.current = refreshRevision;
    refreshDeferral.refreshCause = undefined;
  }
  const handleCompositionStart = useCallback(() => {
    refreshDeferral.current |= COMPOSING;
  }, [refreshDeferral]);
  const handleCompositionEnd = useCallback(() => {
    refreshDeferral.current &= CLEAR_COMPOSING_MASK;
    if (
      mountedChildren.current === 0 &&
      generation.current !==
        readFieldInputGeneration(node, controlled, childValueRevision)
    )
      update();
  }, [
    mountedChildren,
    node,
    update,
    refreshDeferral,
    controlled,
    childValueRevision,
  ]);
  const isOwnRefreshHeld = useCallback(
    (input: FieldNodeInputLifetime) => {
      const cause = refreshDeferral.refreshCause;
      return (
        (refreshDeferral.current & COMPOSING) !== 0 &&
        cause?.lifetime === input &&
        node.revision(FieldNodeEventType.RequestRefresh) === cause.revision
      );
    },
    [node, refreshDeferral],
  );
  return [
    ref,
    generation.current,
    handleCompositionStart,
    handleCompositionEnd,
    update,
    refreshDeferral.release,
    isOwnRefreshHeld,
  ] as const;
};

/**
 * Retain composition cleanup with its always-present deferral cell.
 * @returns A fresh cell whose cleanup preserves the child-ownership bit.
 */
const createRefreshDeferral = (): {
  current: number;
  refreshCause: ReturnType<typeof readFieldNodeRefreshCause> | undefined;
  release: () => void;
} => {
  const deferral: ReturnType<typeof createRefreshDeferral> = {
    current: BIT_MASK_NONE,
    refreshCause: undefined,
    release: () => {
      deferral.current &= CLEAR_COMPOSING_MASK;
    },
  };
  return deferral;
};

/**
 * Preserve IME deferral while replacing the bit owned by committed child proxies.
 * @param deferral - The live input's existing refresh bookkeeping.
 * @param count - Child ownership count at render, subscription or delivery.
 */
const synchronizeMountedChildren = (
  deferral: ReturnType<typeof createRefreshDeferral>,
  count: number,
): void => {
  deferral.current =
    (deferral.current & COMPOSING) |
    (count > 0 ? MOUNTED_CHILDREN : BIT_MASK_NONE);
};
