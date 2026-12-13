import type { FieldNode } from '@/schema-form/core';

import { createErrorVisibilityChecker } from './createErrorVisibilityChecker';

/** One pre-change node eligibility interval, ordered with policy commits. */
type NodeEntry = {
  state: FieldNode['state'];
  isPresent: boolean;
  generation: number;
};
/** Committed policy plus every unreleased preceding value. */
type PolicyHistory = {
  value: unknown;
  entries: readonly { value: unknown; generation: number }[];
};
/** Check every eligibility combination that existed since the last release.
 * @param live - Current condition, including the same context checkErrorVisibility(state) and React-only disabled input.
 * @param state - Current node interaction flags.
 * @param isPresent - Current active/visible conjunction.
 * @param policy - Policy rendered by the current context.
 * @param entries - Node intervals, ascending by generation.
 * @param history - Committed policy and preceding committed intervals.
 * @param includeEnabled - False for child-error aggregates that include hidden nodes.
 * @returns Whether the error stayed eligible throughout all unreleased intervals. */
export const resolveErrorVisibility = (
  live: boolean,
  state: FieldNode['state'],
  isPresent: boolean,
  policy: unknown,
  entries: readonly NodeEntry[],
  history: PolicyHistory | undefined,
  includeEnabled: boolean,
): boolean => {
  if (!live || (includeEnabled && !isPresent)) return false;
  if (
    entries.length === 0 &&
    !history?.entries.length &&
    Object.is(history ? history.value : policy, policy)
  )
    return live;
  let index = 0,
    innerIndex = 0;
  while (true) {
    const nodeEntry = entries[index];
    const policyEntry = history?.entries[innerIndex];
    const beforePolicy = policyEntry
      ? policyEntry.value
      : history
        ? history.value
        : policy;
    if (
      !createErrorVisibilityChecker(beforePolicy)(nodeEntry?.state ?? state) ||
      (includeEnabled && !(nodeEntry?.isPresent ?? isPresent))
    )
      return false;
    if (!nodeEntry && !policyEntry) return true;
    const nodeGeneration = nodeEntry?.generation ?? Infinity;
    const policyGeneration = policyEntry?.generation ?? Infinity;
    if (nodeGeneration <= policyGeneration) index++;
    if (policyGeneration <= nodeGeneration) innerIndex++;
  }
};
