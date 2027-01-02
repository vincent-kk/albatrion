import { same } from '../same';
import type { TraceEvent } from '../traceTypes';
import { overlaps } from './overlaps';

/** A textual-order mechanism evidenced by a concrete settlement stage. */
interface OrderEvidence {
  /** Named reason from the order claim. */
  cause:
    | 'overlapping writes'
    | 'loop sweep'
    | 'conflicting gates'
    | 'default selection';
  /** Output path first affected by the order choice. */
  path: string;
}

/**
 * Extract the order-sensitive choices made in concrete settlement stages.
 * @param trace - Solves, default decisions and injection emissions.
 * @returns Candidate causes starting at their exact target paths.
 */
export function orderCauses(trace: readonly TraceEvent[]): OrderEvidence[] {
  return trace.flatMap((event): OrderEvidence[] => {
    if (event.kind === 'materialize' || event.kind === 'flags') return [];
    if (event.kind === 'solve')
      return [
        ...event.sweptLoopPaths.map(
          (path): OrderEvidence => ({ path, cause: 'loop sweep' }),
        ),
        ...event.conflictingGates.map(
          (path): OrderEvidence => ({ path, cause: 'conflicting gates' }),
        ),
      ];
    if (event.kind === 'default')
      return event.orderPeers.map((path) => ({
        path,
        cause: 'default selection',
      }));
    return event.writes.flatMap((write, index) =>
      event.writes
        .slice(index + 1)
        .filter(
          (later) =>
            overlaps(write.path, later.path) &&
            (write.path !== later.path || !same(write.value, later.value)),
        )
        .map(
          (later): OrderEvidence => ({
            path:
              write.path.length >= later.path.length ? write.path : later.path,
            cause: 'overlapping writes',
          }),
        ),
    );
  });
}
