import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { TILDE_ESCAPE_PREFIX } from '@/schema-form/constants/pointerEscape';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { ReadInput } from '../../../../structures/contract/types/graphInput';

/**
 * Turn authored read paths into reads relative to the rule's host. `..` climbs, `.` stays, a leading `/` or `#`
 * starts at the root, and `@` reads the whole form context. Segments are JSON Pointer escaped.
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
  const segments = path
    .replace(/^#/, $.Root)
    .split($.Separator)
    .map((segment) => segment.replace(/~1/g, $.Separator).replace(/~0/g, TILDE_ESCAPE_PREFIX));
  if (segments[0] === $.Context) return { context: true };
  const read = foldSegments(segments);
  return path.startsWith($.Separator) || path.startsWith($.Fragment)
    ? { fromRoot: true, steps: read.steps }
    : read;
}

/**
 * Fold the segments of a path into a climb and a descent. An absolute path ignores the climb, because nothing is above
 * the root.
 * @param segments - Unescaped segments
 * @returns The climb and the descent from its end
 */
function foldSegments(segments: readonly string[]) {
  let climbSteps = 0;
  const steps: string[] = [];
  for (const segment of segments)
    if (segment === $.Parent) steps.length ? steps.pop() : climbSteps++;
    else if (segment !== $.Current && segment !== EMPTY_STRING) steps.push(segment);
  return { climbSteps, steps };
}
