import { NOOP_FUNCTION } from '@winglet/common-utils/constant';

import type { Fn, Nullish } from '@aileron/declare';

import type { FieldNode } from '@/schema-form/core';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { readChildErrorSnapshot } from './childErrorStore/readChildErrorSnapshot';
import { subscribeChildErrorStore } from './childErrorStore/subscribeChildErrorStore';
import type {
  ChildErrorStore,
  ChildErrorStoreState,
} from './childErrorStore/types';

/**
 * Own one hook's parent/child error subscription and constant-time live snapshot.
 * @param node - Container whose current errors are read without modifying node state
 * @param children - Render-selected child identities replaced with the hook store
 * @param disabled - Keep cold reads and suppress subscriptions when true
 * @returns React-compatible subscribe and snapshot functions with explicit cleanup
 */
export const createChildErrorStore = (
  node: FieldNode,
  children: readonly FieldNode[] | Nullish,
  disabled?: boolean,
): ChildErrorStore => {
  const state: ChildErrorStoreState = {
    base: EMPTY_STRING,
    version: 0,
    isSubscribed: false,
  };
  return {
    subscribe: (listener: Fn) =>
      disabled
        ? NOOP_FUNCTION
        : subscribeChildErrorStore(node, children, state, listener),
    getSnapshot: () => {
      if (!state.isSubscribed) {
        const revision = readChildErrorSnapshot(node);
        if (revision !== state.closedRevision) return revision;
      }
      return state.version === 0
        ? state.base
        : `${state.base}#${state.version}`;
    },
  };
};
