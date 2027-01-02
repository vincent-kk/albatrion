import { JSONPointer as $, FragmentPrefix } from '../constants/JSONPointer';
import {
  PointerOperator,
  type PointerSegment,
} from '../constants/PointerOperator';
import { joinPointer } from './joinPointer';
import { parsePointer } from './parsePointer';
import { parsePointerSegments } from './parsePointerSegments';

/** Segment prefix matching a `.` or `..` relative operator inside a pointer. */
const CURRENT_SEGMENT_PREFIX = `${$.Separator}${$.Current}`;

/**
 * Resolve an authored dependency or reference address against its host node.
 * @param basePath - Canonical address of the host node; the empty string is the root.
 * @param pointer - `@` (context), `#` (root), a `/`- or `#/`-prefixed absolute address, or relative steps made of `.`, `..` and names.
 * @param aboveRoot - Control paths use `absent` to distinguish a relative climb past the root from the root itself.
 * @returns The canonical address, `@` for context, or undefined for a missing ancestor in absent mode.
 */
export function resolvePointer(basePath: string, pointer: string): string;
export function resolvePointer(
  basePath: string,
  pointer: string,
  aboveRoot: 'absent',
): string | undefined;
export function resolvePointer(
  basePath: string,
  pointer: string,
  aboveRoot?: 'absent',
): string | undefined {
  if (pointer === $.Context) return $.Context;
  if (pointer === $.Fragment) return $.Root;
  if (pointer === $.Parent) {
    if (aboveRoot && basePath === $.Root) return undefined;
    const end = basePath.lastIndexOf($.Separator);
    return end > 0 ? basePath.slice(0, end) : $.Root;
  }
  if (pointer === $.Current) return basePath;
  if (pointer[0] === $.Separator && !pointer.includes(CURRENT_SEGMENT_PREFIX))
    return pointer;
  if (
    pointer.startsWith(FragmentPrefix) &&
    !pointer.includes(CURRENT_SEGMENT_PREFIX)
  )
    return pointer.slice(1);
  const parsed = parsePointer(pointer);
  const resolved: PointerSegment[] = parsed.isAbsolute
    ? []
    : [...parsePointerSegments(basePath)];
  for (let index = 0; index < parsed.segments.length; index++) {
    const segment = parsed.segments[index];
    if (segment === PointerOperator.Parent) {
      if (aboveRoot && !parsed.isAbsolute && !resolved.length) return undefined;
      resolved.pop();
    } else if (segment !== PointerOperator.Current) {
      if (
        segment === $.Root &&
        index === parsed.segments.length - 1 &&
        index > 0 &&
        typeof parsed.segments[index - 1] !== 'string'
      )
        continue;
      resolved.push(segment);
    }
  }
  return joinPointer(resolved);
}
