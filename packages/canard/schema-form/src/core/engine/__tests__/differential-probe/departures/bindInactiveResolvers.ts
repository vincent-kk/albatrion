import type { InactiveResolver, Result } from '../../step-reference/types';
import type { readPaths } from '../engine/readPaths';
import type { DepartureCall, ProbeForm } from '../types';
import { observeResolver } from './observeResolver';

/**
 * Register the same departure observers on both live versions of each field.
 * @param registrations - Registrations supplied in caller order
 * @param after - Live engine readings from the mount
 * @param readings - Reference readings from the mount
 * @param engineCalls - Engine resolver calls observed at the current boundary
 * @param referenceCalls - Model resolver calls observed at the current boundary
 * @returns Registrations grouped by reference lifetime
 */
export function bindInactiveResolvers(
  registrations: NonNullable<ProbeForm['inactiveResolvers']>,
  after: ReturnType<typeof readPaths>,
  readings: Result['readings'],
  engineCalls: DepartureCall[],
  referenceCalls: DepartureCall[],
): ReadonlyMap<number, readonly InactiveResolver[]> {
  const bound = new Map<number, InactiveResolver[]>();
  for (const [index, { path, resolve }] of registrations.entries()) {
    const node = after.get(path)?.node;
    const reading = readings.get(path);
    if (!node || !reading?.isLive)
      throw new Error('Cannot register inactive resolver at ' + path);
    if (
      registrations
        .slice(0, index)
        .some((entry) => entry.path === path && entry.resolve === resolve)
    )
      continue;
    const resolver = `registered/${index}`;
    node.onInactive(observeResolver(resolve, engineCalls, resolver));
    const observed = observeResolver(resolve, referenceCalls, resolver);
    const current = bound.get(reading.instance);
    if (current) current.push(observed);
    else bound.set(reading.instance, [observed]);
  }
  return bound;
}
