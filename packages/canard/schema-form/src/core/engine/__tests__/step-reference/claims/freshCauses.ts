import { atOrBelow } from '../atOrBelow';
import { listFields } from '../listFields';
import type { TraceEvent } from '../traceTypes';
import type { Result, Template } from '../types';
import { workingOutput } from '../workingOutput';

/** The named fresh-load causes, with default cases kept separate. */
type FreshCause =
  | 'hidden source'
  | 'stored union source not carried by the load'
  | 'live empty injectTo'
  | 'live empty derived'
  | 'marked empty default'
  | 'live empty default';

/** Cause supported by an observed fresh-load effect. */
interface Evidence {
  /** Category of the effect. */
  cause: FreshCause;
  /** Target of the effect. */
  path: string;
}

/**
 * Collect concrete fresh-load effects that can explain changed output paths.
 * @param original - Commit supplying the live load value.
 * @param template - Template of that commit's schema.
 * @param trace - Stages taken by the fresh load.
 * @returns Evidence grouped by effect, with marks resolved by storage ID.
 */
export function freshCauses(
  original: Result,
  template: Template,
  trace: readonly TraceEvent[],
): Evidence[] {
  const slots = new Map(
    listFields(template, original.state.sources).map(({ path, slot }) => [
      path,
      slot.id,
    ]),
  );
  return trace.flatMap((event): Evidence[] => {
    if (event.kind === 'materialize' || event.kind === 'flags') return [];
    if (event.kind === 'solve')
      return event.filledByFormula
        .filter((path) => {
          const before = original.readings.get(path);
          return before?.isLive && before.output === undefined;
        })
        .map((path) => ({ path, cause: 'live empty derived' }));
    if (event.kind === 'inject')
      return (event.appliedAtLoad ?? []).flatMap(({ path: target, value }) => {
        const payload = workingOutput(template, value);
        return [...original.readings].flatMap(([path, before]) =>
          before.isLive &&
          before.output === undefined &&
          atOrBelow(target, path) &&
          payload.read(path.slice(target.length)) !== undefined
            ? [{ path, cause: 'live empty injectTo' }]
            : [],
        );
      });
    const before = original.readings.get(event.path);
    if (!before?.isLive || before.output !== undefined) return [];
    const id = slots.get(event.path);
    const isMarked = id !== undefined && original.state.memory.marks.has(id);
    return [
      {
        path: event.path,
        cause: isMarked ? 'marked empty default' : 'live empty default',
      },
    ];
  });
}
