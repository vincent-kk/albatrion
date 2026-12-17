import {
  WRITER_KIND_OWN_REACTION,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Touch } from '../../../../structures/contract/types/operationOutcome';
import type { State } from '../../../../structures/state/types/state';
import { formatPath } from '../../../../structures/state/utils/address/formatPath';

/**
 * Include each surviving handler write in delivery order, identifying whether the addressed field fired it.
 * @param state - The state after checkpoint selection.
 * @param target - The caller's occurrence, or -1 for a form-wide input.
 * @param touches - Operation touches, beginning with those of the caller.
 * Registers canonical handler touch pointers for source attribution.
 */
export function appendInjectionTouches(state: State, target: number, touches: Touch[]): void {
  const injections = state.injections;
  if (!injections?.applied.length) return;
  const paths = injections.touchPaths = new Set<string>();
  for (const { path, owner } of injections.applied) {
    touches.push({ segments: path, isWhole: true, writer: owner === target ? WRITER_KIND_OWN_REACTION : 'foreignReaction' });
    paths.add(formatPath(path));
  }
}
