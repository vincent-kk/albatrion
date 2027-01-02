import type { GeneratedRouting } from './observeGeneratedRouting';

/** Seeds whose validator issues differ between two configurations, by cause. */
export interface WrittenIssueDifference {
  /** Seeds whose issues become equal once every rejected key is put back on its instance path: the plugins' rewrite differs. */
  readonly rewrite: number;
  /** Seeds whose issues still differ then: the validators themselves report differently. */
  readonly validators: number;
}

/**
 * Compare the validator issues two configurations wrote for each seed both validated.
 * @param left - Generated routing of one configuration.
 * @param right - Generated routing of the other configuration, over the same seeds.
 * @returns The number of differing seeds, by cause.
 */
export const compareWrittenIssues = (
  left: GeneratedRouting,
  right: GeneratedRouting,
): WrittenIssueDifference => {
  let rewrite = 0;
  let validators = 0;
  for (const [seed, written] of left.written) {
    const other = right.written.get(seed);
    if (!other || isEqual(written, other)) continue;
    if (
      isEqual(
        written.map(undoRejectedKey).sort(),
        other.map(undoRejectedKey).sort(),
      )
    )
      rewrite++;
    else validators++;
  }
  return { rewrite, validators };
};

/**
 * Report whether two sorted issue lists are equal.
 * @param left - Sorted issue strings.
 * @param right - Sorted issue strings.
 * @returns True when both hold the same strings in the same order.
 */
const isEqual = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length &&
  left.every((issue, index) => issue === right[index]);

/**
 * Put a `false schema` issue's rejected key back on its instance path, as if no plugin had moved it.
 * @param written - One issue as a `[dataPath, keyword, rejectedKey, schemaPath]` JSON string.
 * @returns The same issue without a rejected key.
 */
const undoRejectedKey = (written: string): string => {
  const [dataPath, keyword, rejectedKey, schemaPath]: unknown[] =
    JSON.parse(written);
  if (keyword !== 'false schema' || typeof rejectedKey !== 'string')
    return written;
  const token = rejectedKey.replace(/~/g, '~0').replace(/\//g, '~1');
  return JSON.stringify([`${dataPath}/${token}`, keyword, null, schemaPath]);
};
