import type { ResolverInput } from '../../../../../structures/contract/types/calculator';
import type { DepartureCallbacks } from '../../../../../structures/state/types/departureCallbacks';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { orderPreviousLayout } from '../../../utils/lifetimes/orderPreviousLayout';
import { readRef } from '../../../utils/lifetimes/readRef';
import { resolveDeparture } from './resolveDeparture';

/**
 * Bind registered resolvers to the preceding lifetimes and the operation's report sink.
 * @param engineState - The mounted engine with previous readings.
 * @param state - The operation's core state.
 * @param registrations - Ordered resolver services supplied by the caller.
 * @returns Services used by commit for eligible departures, or absence when none were registered.
 */
export function collectDepartureCallbacks(
  engineState: EngineState, state: State, registrations: readonly ResolverInput[],
): DepartureCallbacks | undefined {
  if (registrations.length === 0) return undefined;
  const byRef = new Map<number, ResolverInput[]>();
  for (const registration of registrations) {
    const current = byRef.get(registration.ref);
    if (current) current.push(registration);
    else byRef.set(registration.ref, [registration]);
  }
  return {
    order: (ids) => orderPreviousLayout(engineState, ids, (id) => readRef(engineState, state, id)),
    resolve: (id) => {
      const ref = readRef(engineState, state, id);
      const resolvers = byRef.get(ref);
      return resolvers && resolveDeparture(engineState, state, ref, resolvers);
    },
  };
}
