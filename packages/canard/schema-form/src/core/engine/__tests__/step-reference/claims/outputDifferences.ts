import { isRecord } from '../isRecord';
import { same } from '../same';

/** A leaf value or a changed container boundary. */
interface OutputDifference {
  /** Absolute pointer into the live output. */
  path: string;
  /** Reading from the original commit. */
  original: unknown;
  /** Reading from the independent replay. */
  replayed: unknown;
}

/**
 * Compare live output recursively, preserving paths for changed leaves and shapes.
 * @param original - Original committed output.
 * @param replayed - Independently committed output.
 * @param path - Enclosing JSON Pointer, or the root by default.
 * @returns Path-level differences, with structurally equal subtrees omitted.
 */
export function outputDifferences(
  original: unknown,
  replayed: unknown,
  path = '',
): OutputDifference[] {
  if (same(original, replayed)) return [];
  if (Array.isArray(original) && Array.isArray(replayed))
    return Array.from(
      { length: Math.max(original.length, replayed.length) },
      (_, index) =>
        outputDifferences(original[index], replayed[index], path + '/' + index),
    ).flat();
  if (isRecord(original) && isRecord(replayed))
    return [
      ...new Set([...Object.keys(original), ...Object.keys(replayed)]),
    ].flatMap((key) =>
      outputDifferences(
        original[key],
        replayed[key],
        path + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1'),
      ),
    );
  return [{ path, original, replayed }];
}
