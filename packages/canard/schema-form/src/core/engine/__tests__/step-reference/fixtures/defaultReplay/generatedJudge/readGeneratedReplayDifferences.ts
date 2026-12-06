import { encodeReplayData } from '../encodeReplayData';
import type { GeneratedReplayMismatch } from './readGeneratedReplayChecks';
import { readDifferingOperands } from './readGeneratedReplayDifferences/readDifferingOperands';

/** A differing encoded operand at an exact path in one comparison channel. */
export interface GeneratedReplayDifference extends GeneratedReplayMismatch {
  readonly path: string;
}

/**
 * Retain encoded values at every differing path, including structural capture entries.
 * @param mismatches - Failed assertions from the replay comparers
 * @param firstOnly - Stop each failed channel at its first distinct operand
 * @returns Ordered, pasteable cases that retain key sets, order and aliases in the original encoding
 */
export function readGeneratedReplayDifferences(
  mismatches: readonly GeneratedReplayMismatch[], firstOnly?: true,
): GeneratedReplayDifference[] {
  return mismatches.flatMap(({ channel, actual, expected }) => {
    const property = / · (view|solved|outcome)\./.test(channel);
    const row = { channel, actual, expected, path: '' };
    if (firstOnly && channel.endsWith('internal object crossings') && Array.isArray(actual) && Array.isArray(expected))
      return [{ ...row, path: '/0', actual: actual[0], expected: expected[0] }];
    const entries = readDifferingOperands(row, property, firstOnly);
    const differences = firstOnly ? [entries.next().value].filter((entry) => entry !== undefined) : [...entries];
    return differences.length ? differences : [{ ...row, actual: encodeReplayData(actual), expected: encodeReplayData(expected) }];
  });
}
