import { unescapeSegment } from '@winglet/json/pointer-escape';

import {
  joinPointer,
  parsePointerSegments,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import { append } from '../append';

/**
 * Resolve an authored injection address using the package's pointer convention.
 * @param source - Reference pointer of the firing field.
 * @param address - Address returned by its handler.
 * @returns Reference and package pointers, or undefined if a step is an operator.
 */
export function resolveInjectionAddress(
  source: string,
  address: string,
): { path: string; targetPath: string } | undefined {
  const names =
    source === '' ? [] : source.slice(1).split('/').map(unescapeSegment);
  const targetPath = resolvePointer(joinPointer(names), address);
  const segments = parsePointerSegments(targetPath);
  let path = '';
  for (const segment of segments) {
    if (typeof segment !== 'string') return undefined;
    path = append(path, segment);
  }
  return { path, targetPath };
}
