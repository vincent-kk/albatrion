import type { CheckpointRows } from '../../projection/candidate/rows/CheckpointRows';
import type { directProjectedChildren } from '../../projection/utils/projectionReadings';
import type { ViewRunSegment } from '../ViewRunSegment';
import { readRunOccurrence } from './readRunOccurrence';

/**
 * Close an observation over one child interval without retaining the collecting draft.
 * @param direct - Selected version's exact child readers
 * @param segment - Certified coordinates at the same owner
 * @param readPrevious - Lookup in the preceding selected occurrence pages
 * @param channel - Position table of the requested observation
 * @returns One version-local occurrence lookup for the interval.
 */
export function bindRunOccurrence(
  direct: NonNullable<ReturnType<typeof directProjectedChildren.get>>,
  segment: ViewRunSegment,
  readPrevious: ReturnType<CheckpointRows['pinPreviousReadings']>,
  channel: 'preorder' | 'live',
) {
  return (position: number) => readRunOccurrence(direct, segment, position, readPrevious, channel);
}
