import { observeEdge } from '../step-reference/observeEdge';
import type { Result, State } from '../step-reference/types';

/**
 * Read reference deliveries using only its own entry subscriptions.
 * @param previous - Reference boundary at entry, absent on first mount.
 * @param result - Reference boundary after settlement.
 * @returns Ordered net deliveries eligible for the reference subscriptions.
 */
export function readReferenceEdge(previous: State | undefined, result: Result) {
  const edge = observeEdge(previous, result);
  const prior = previous?.failedReadings ?? previous?.committed;
  const subscribed = (path: string) =>
    prior ? prior.get(path)?.isLive === true : path === '';
  return {
    ...edge,
    values: edge.values.filter(subscribed),
    types: edge.types.filter(subscribed),
    liveness: previous ? edge.liveness.filter((path) => path !== '') : [],
  };
}
