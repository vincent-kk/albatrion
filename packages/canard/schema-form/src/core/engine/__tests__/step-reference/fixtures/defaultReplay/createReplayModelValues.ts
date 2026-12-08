import { EMPTY_OBJECT } from '@winglet/common-utils/constant';

import type { ReplayModelValueAudit } from './types/ReplayModelValueAudit';
import { markReplayOwnedData } from './createReplayModelValues/markReplayOwnedData';

/**
 * Establish identity membership for one taint replay's caller data and model producer results.
 * @param audit - Optional evidence for object returns by producer
 * @returns A first-producer map and the two sources of model-value membership
 */
export function createReplayModelValues(audit?: ReplayModelValueAudit) {
  const producers = new WeakMap<object, string>();
  let hasUnownedLeaves = false;
  producers.set(EMPTY_OBJECT, 'package EMPTY_OBJECT stand-in');
  return {
    producers,
    /** Whether a producer omitted a non-model leaf that the crossing walks must still inspect. */
    hasUnownedProducerLeaves: () => hasUnownedLeaves,
    /** Admit caller data and its plain-data descendants. @param value - Exact caller input. @returns Nothing. */
    markCallerData(value: unknown) {
      markReplayOwnedData(value, 'caller-supplied data', producers, true);
    },
    /**
     * Admit eligible producer identities and record anchor and opaque-leaf coverage.
     * @param producer - Registered producer name
     * @param value - Exact result, including primitives
     * @param anchor - Optional registered module and anchor index
     * @returns Nothing
     */
    markProduced(producer: string, value: unknown, anchor?: string) {
      if (audit && anchor) audit.anchors[anchor] = (audit.anchors[anchor] ?? 0) + 1;
      if (!value || typeof value !== 'object') return;
      if (audit) audit.returns[producer] = (audit.returns[producer] ?? 0) + 1;
      if (markReplayOwnedData(value, producer, producers, false, audit)) hasUnownedLeaves = true;
    },
  };
}
