import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { isRecord } from '../../step-reference/isRecord';
import { same } from '../../step-reference/same';
import type { Difference } from '../types';

/**
 * Compare output keys individually, including own keys with an undefined value.
 * @param operation - Public boundary that produced the values.
 * @param channel - Value channel whose differences the caller records.
 * @param path - Pointer to the addressed value.
 * @param engine - Published engine value.
 * @param reference - Published reference value.
 * @returns Independent discrepancies, preserving whole arrays and incompatible kinds.
 */
export function valueDifferences(
  operation: number,
  channel: string,
  path: string,
  engine: unknown,
  reference: unknown,
): Difference[] {
  if (same(engine, reference)) return [];
  if (!isRecord(engine) || !isRecord(reference))
    return [{ operation, channel, path, engine, reference }];
  const result: Difference[] = [];
  for (const key of new Set([
    ...Object.keys(engine),
    ...Object.keys(reference),
  ])) {
    const child = appendSegment(path, key);
    if (
      hasOwnProperty(engine, key) !== hasOwnProperty(reference, key) &&
      engine[key] === undefined &&
      reference[key] === undefined
    )
      result.push({
        operation,
        channel: channel + ' key',
        path: child,
        engine: hasOwnProperty(engine, key),
        reference: hasOwnProperty(reference, key),
      });
    else
      result.push(
        ...valueDifferences(
          operation,
          channel,
          child,
          engine[key],
          reference[key],
        ),
      );
  }
  return result.map((difference) => ({ ...difference, readAt: path }));
}
