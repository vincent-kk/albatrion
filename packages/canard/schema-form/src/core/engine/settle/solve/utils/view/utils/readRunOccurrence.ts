import type { CheckpointRows } from '../../projection/candidate/rows/CheckpointRows';
import { directProjectedChildren } from '../../projection/utils/projectionReadings';
import { readOccupiedChild } from '../../projection/recipes/readOccupiedChild';
import type { ProjectedField } from '../../../types/projectedField';
import { ViewRunSummaries } from '../ViewRunSummaries';
import type { ViewRunSegment } from '../ViewRunSegment';

/**
 * Open a specific occurrence only when its version-local value is observed.
 * @param direct - Assembly lookup at the root of the borrowed segment
 * @param segment - Sealed child coordinates of that assembly
 * @param position - Exact requested preorder coordinate
 * @param readPrevious - Selected predecessor's reading witnesses
 * @param channel - Preorder visits or first live publication order
 * @returns The current projected occurrence when its geometry can locate the coordinate.
 */
export function readRunOccurrence(
  direct: NonNullable<ReturnType<typeof directProjectedChildren.get>>,
  segment: ViewRunSegment,
  position: number,
  readPrevious: ReturnType<CheckpointRows['pinPreviousReadings']>,
  channel: 'preorder' | 'live',
): ProjectedField | undefined {
  const first = segment[channel];
  const stride = channel === 'preorder' ? segment.preorderWidth : segment.liveWidth;
  if (!stride) return undefined;
  const childOffset = Math.floor((position - first) / stride);
  const read = readOccupiedChild.get(direct) ?? direct.childAt;
  const child = read(segment.first + childOffset);
  if (!child || position === first + childOffset * stride) return child;
  const instance = child.source.instance;
  const before = instance === undefined ? undefined : readPrevious(instance);
  const children = directProjectedChildren.get(child);
  const witness = ViewRunSummaries.before(before);
  const relative = position - first - childOffset * stride;
  const nested = witness?.segments.find((run) => relative >= run[channel] &&
    relative < run[channel] + (run.until - run.first) *
      (channel === 'preorder' ? run.preorderWidth : run.liveWidth));
  return children && nested ? readRunOccurrence(children, nested, relative, readPrevious, channel) : undefined;
}
