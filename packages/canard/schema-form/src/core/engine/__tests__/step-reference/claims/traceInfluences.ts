import type { Influence, TraceEvent } from '../traceTypes';

/**
 * Collect dependencies witnessed in the solved and reacting layers of a replay.
 * @param trace - Settlement trace events in operation order.
 * @returns Edges from read paths to output or reaction targets.
 */
export function traceInfluences(trace: readonly TraceEvent[]): Influence[] {
  return trace.flatMap((event): readonly Influence[] => {
    if (event.kind === 'solve') return event.influences;
    if (event.kind === 'inject')
      return event.writes.map(({ source, path }) => ({
        from: source,
        to: path,
      }));
    return [];
  });
}
