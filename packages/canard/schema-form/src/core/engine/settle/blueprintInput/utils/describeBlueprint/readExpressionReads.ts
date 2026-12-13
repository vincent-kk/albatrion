import type { ReadInput } from '../../../types/engineContract/formInput';

/** First segment of a read of the form context. */
const CONTEXT_SEGMENT = '@';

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
    .replace(/^#/, '')
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));
  if (segments[0] === CONTEXT_SEGMENT) return { context: true };
  if (path.startsWith('/') || path.startsWith('#'))
    return { fromRoot: true, steps: segments.slice(1).filter(Boolean) };
  return readRelativeRead(segments);
}

/**
 * Fold the segments of a relative path into a climb and a descent.
 * @param segments - Unescaped segments
 * @returns The relative read
 */
function readRelativeRead(segments: readonly string[]): ReadInput {
  let climbSteps = 0;
  const steps: string[] = [];
  for (const segment of segments)
    if (segment === '..') steps.length ? steps.pop() : climbSteps++;
    else if (segment !== '.' && segment !== '') steps.push(segment);
  return { climbSteps, steps };
}
