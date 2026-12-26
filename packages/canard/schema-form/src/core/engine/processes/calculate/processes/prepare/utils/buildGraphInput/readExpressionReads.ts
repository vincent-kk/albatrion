import {
  PointerOperator,
  type PointerSegment,
  parsePointer,
} from '@/schema-form/helpers/jsonPointer';
import { ESCAPED_CONTEXT_SEGMENT } from '@/schema-form/constants/pointerEscape';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { ReadInput } from '../../../../structures/contract/types/graphInput';

/**
 * Turn authored read paths into reads relative to the rule's host. `..` climbs, `.` stays, a leading `/` or `#`
 * starts at the root, and a leading `@` reads the whole form context. A name that is spelled like one of these is written
 * with its percent spelling.
 * @param dependencies - Authored read paths in call order
 * @returns One read per path, in the same order
 */
export function readExpressionReads(
  dependencies: readonly string[],
): ReadInput[] {
  return dependencies.map(readExpressionRead);
}

/**
 * Turn one authored read path into a read.
 * @param path - Authored read path
 * @returns The read
 */
function readExpressionRead(path: string): ReadInput {
  const { isAbsolute, segments } = parsePointer(path);
  if (segments[0] === PointerOperator.Context) return { context: true };
  const read = foldSegments(segments);
  return isAbsolute ? { fromRoot: true, steps: read.steps } : read;
}

/**
 * Fold the segments of a path into a climb and a descent. An absolute path ignores the climb, because nothing is above
 * the root. An empty name counts, except where a path ends right after an operator (`./`, `../`). A later `@` stays in
 * the descent under the spelling no field can have, and `resolveRead` tells whether it stands at the root.
 * @param segments - Decoded names and operators
 * @returns The climb and the descent from its end
 */
function foldSegments(segments: readonly PointerSegment[]) {
  let climbSteps = 0;
  const steps: string[] = [];
  segments.forEach((segment, index) => {
    if (segment === PointerOperator.Parent) steps.length ? steps.pop() : climbSteps++;
    else if (typeof segment !== 'string') {
      if (segment !== PointerOperator.Current) steps.push(ESCAPED_CONTEXT_SEGMENT);
    } else if (segment !== EMPTY_STRING || !isAfterOperator(segments, index)) steps.push(segment);
  });
  return { climbSteps, steps };
}

/** Tell whether a segment is the last of its path and directly follows an operator. */
const isAfterOperator = (segments: readonly PointerSegment[], index: number): boolean =>
  index === segments.length - 1 && index > 0 && typeof segments[index - 1] !== 'string';
