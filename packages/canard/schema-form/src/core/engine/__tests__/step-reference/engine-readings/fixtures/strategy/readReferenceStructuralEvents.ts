import { same } from '../../../same';
import type { Reading, Result, State } from '../../../types';

/**
 * Read ordered notifications implied by each subscribed reference lifetime.
 * @param previous - Reference entry state; before initial mount only root is subscribed.
 * @param result - Independent reference endpoint.
 * @param reload - Whether to align surviving occurrences by address and kind on a fresh load.
 * @returns Schema events and child events with the published child path lists.
 */
export function readReferenceStructuralEvents(
  previous: State | undefined,
  result: Result,
  reload: boolean,
) {
  const before = previous?.failedReadings ?? previous?.committed;
  const after = result.readings;
  const childrenBefore = indexChildren(before);
  const childrenAfter = indexChildren(after);
  const current = new Map(
    [...after]
      .filter(([, reading]) => reading.isLive)
      .map(([path, reading]) => [reading.instance, path]),
  );
  const compareSchema =
    !previous?.failedReadings && !result.state.failedReadings;
  const schemaEvents: string[] = [];
  const childrenEvents: [string, readonly string[] | null][] = [];
  for (const [path, reading] of before ?? []) {
    if (!reading.isLive) continue;
    const nextPath = reload ? path : current.get(reading.instance);
    if (nextPath === undefined) continue;
    const next = after.get(nextPath);
    if (!next?.isLive || (reload && next.nodeType !== reading.nodeType))
      continue;
    const oldChildren = childrenBefore.get(path) ?? [];
    const newChildren = childrenAfter.get(nextPath) ?? [];
    const childPaths = newChildren.map(([child]) => child);
    const sameChildren = reload
      ? same(
          oldChildren.map(([child]) => child),
          childPaths,
        ) &&
        childPaths.every(
          (child) =>
            before?.get(child)?.nodeType === after.get(child)?.nodeType,
        )
      : same(
          oldChildren.map(([, instance]) => instance),
          newChildren.map(([, instance]) => instance),
        );
    if (!sameChildren || reading.strategy !== next.strategy)
      childrenEvents.push([
        nextPath,
        next.strategy === 'terminal' ? null : childPaths,
      ]);
    if (!compareSchema) continue;
    const previousSchema =
      previous?.committedCallbacks?.schemas.get(path)?.jsonSchema;
    const nextSchema =
      result.state.committedCallbacks?.schemas.get(nextPath)?.jsonSchema;
    if (!same(previousSchema, nextSchema)) schemaEvents.push(nextPath);
  }
  return {
    schemaEvents: compareSchema ? schemaEvents : undefined,
    childrenEvents,
  };
}

/** Index direct live children by parent while retaining canonical tree order. */
function indexChildren(readings: ReadonlyMap<string, Reading> | undefined) {
  const parents = new Map<string, [string, number][]>();
  for (const [path, { isLive, instance }] of readings ?? []) {
    if (!isLive || !path) continue;
    const parent = path.slice(0, path.lastIndexOf('/'));
    const children = parents.get(parent) ?? [];
    children.push([path, instance]);
    parents.set(parent, children);
  }
  return parents;
}
