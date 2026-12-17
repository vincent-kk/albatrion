import { removeUndefined } from '@winglet/common-utils/object';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  FAILURE_SUBJECT_RESOLVER,
  OPERATION_REPORT_FAILURE,
  OPERATION_REPORT_VALUE_REFUSED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { CallbackSite, ResolverInput } from '../../../../../structures/contract/types/calculator';
import type { State } from '../../../../../structures/state/types/state';
import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { copyOnEntry } from '../../../../../structures/state/utils/values/copyOnEntry';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';

/**
 * Resolve a departing lifetime from its preceding publication and collect failures in invocation order.
 * @param engineState - Engine holding the preceding public readings and reentrancy guard.
 * @param state - The state receiving this operation's resolver reports.
 * @param ref - Ref of the eligible departing lifetime.
 * @param resolvers - That lifetime's resolvers, in registration order.
 * @returns The last defined replacement, or undefined when every resolver declined.
 */
export function resolveDeparture(engineState: EngineState, state: State, ref: number, resolvers: readonly ResolverInput[]): unknown {
  const self = engineState.readings[ref];
  if (!self) return undefined;
  const parent = self.parentRef === undefined ? undefined : engineState.readings[self.parentRef];
  const path = formatPath(self.segments);
  const host = { path, edge: self.edge, ref: resolvers[0].ref };
  let replacement: unknown;
  for (const [index, resolver] of resolvers.entries()) {
    const schemaPath = appendSegment(appendSegment(self.edge.shape.schemaPath, 'onInactive'), index);
    const site: CallbackSite = { self, parent, path, schemaPath };
    try {
      engineState.resolvingState = state;
      const value = copyOnEntry(resolver.resolve(removeUndefined(self.output, COPY_REMOVE_UNDEFINED_OPTIONS), site), [], true);
      if (value === CYCLIC) (state.inputReports ??= []).push({ kind: OPERATION_REPORT_VALUE_REFUSED, path });
      else if (value !== undefined) replacement = value;
    } catch (cause) {
      (state.inputReports ??= []).push({ kind: OPERATION_REPORT_FAILURE, subject: FAILURE_SUBJECT_RESOLVER, host, schemaPath, cause });
    } finally {
      engineState.resolvingState = undefined;
    }
  }
  return replacement;
}
