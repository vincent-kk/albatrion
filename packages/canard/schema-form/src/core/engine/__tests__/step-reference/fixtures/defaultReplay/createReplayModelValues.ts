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
  producers.set(EMPTY_OBJECT, 'package EMPTY_OBJECT stand-in');
  return {
    producers,
    markCallerData(value: unknown) {
      markReplayOwnedData(value, 'caller-supplied data', producers, true);
    },
    markProduced(producer: string, value: unknown, anchor?: string) {
      if (audit && anchor) audit.anchors[anchor] = (audit.anchors[anchor] ?? 0) + 1;
      if (!value || typeof value !== 'object') return;
      if (audit) audit.returns[producer] = (audit.returns[producer] ?? 0) + 1;
      markReplayOwnedData(value, producer, producers);
    },
  };
}
