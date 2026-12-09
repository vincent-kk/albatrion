// Frozen for judge W from src/core/engine/settle/solve/utils/graph/hasTrailingReadInfluence.ts at 544b08ba1.
import { isDescendantPath } from '../../../../../../helpers/jsonPointer/utils/isDescendantPath';
import { parsePointerSegments } from '../../../../../../helpers/jsonPointer/utils/parsePointerSegments';
import { readFormattedPointerSegment } from '../../../../../../helpers/jsonPointer/utils/readFormattedPointerSegment';

import { isCanonicalArrayIndex } from '../../../../utils/paths/isCanonicalArrayIndex';

/**
 * Decide whether a later array slot can make an earlier published read present.
 * @param reader - Published read pointer, possibly beneath a position
 * @param writer - Field whose output an equation changes
 * @param trimmed - Host pointers with a possible trailing-empty mask
 * @returns Whether the writer shares a trimmed suffix containing the read
 */
export const hasTrailingReadInfluence = (
  reader: string,
  writer: string,
  trimmed: readonly string[],
): boolean =>
  trimmed.some((array) => {
    if (!isDescendantPath(reader, array) || !isDescendantPath(writer, array))
      return false;
    const offset = parsePointerSegments(array).length;
    const readIndex = readFormattedPointerSegment(reader, offset);
    const writeIndex = readFormattedPointerSegment(writer, offset);
    return (
      readIndex !== undefined &&
      writeIndex !== undefined &&
      isCanonicalArrayIndex(readIndex) &&
      isCanonicalArrayIndex(writeIndex) &&
      Number(writeIndex) >= Number(readIndex)
    );
  });
