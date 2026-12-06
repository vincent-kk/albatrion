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
 * @returns Ordered, pasteable cases that retain key sets, order and aliases in the original encoding
 */
export function readGeneratedReplayDifferences(
  mismatches: readonly GeneratedReplayMismatch[],
): GeneratedReplayDifference[] {
  return mismatches.flatMap(({ channel, actual, expected }) => {
    const property = / · (view|solved|outcome)\./.test(channel);
    const row = { channel, actual, expected, path: '' };
    const differences = [...readDifferingOperands(row, property)];
    return differences.length ? differences : [{ ...row, actual: encodeReplayData(actual), expected: encodeReplayData(expected) }];
  });
}
