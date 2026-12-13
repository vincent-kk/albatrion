import type { ResolverInput } from '../../../../../../types/engineContract/formEngine';
import type { DepartureCallbacks } from '../../../../../types/departureCallbacks';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import { orderPreviousLayout } from '../lifetimes/orderPreviousLayout';
import { readRef } from '../lifetimes/readRef';
import { resolveDeparture } from './resolveDeparture';

/**
 * Bind registered resolvers to the preceding lifetimes and the operation's report sink.
 * @param state - The mounted engine with previous readings.
 * @param form - The operation's core form.
 * @param registrations - Ordered resolver services supplied by the caller.
 * @returns Services used by commit for eligible departures, or absence when none were registered.
 */
export function collectDepartureCallbacks(
  state: EngineState, form: Form, registrations: readonly ResolverInput[],
): DepartureCallbacks | undefined {
  if (registrations.length === 0) return undefined;
  const byRef = new Map<number, ResolverInput[]>();
  for (const registration of registrations) {
    const current = byRef.get(registration.ref);
    if (current) current.push(registration);
    else byRef.set(registration.ref, [registration]);
  }
  return {
    order: (ids) => orderPreviousLayout(state, ids, (id) => readRef(state, form, id)),
    resolve: (id) => {
      const ref = readRef(state, form, id);
      const resolvers = byRef.get(ref);
      return resolvers && resolveDeparture(state, form, ref, resolvers);
    },
  };
}
