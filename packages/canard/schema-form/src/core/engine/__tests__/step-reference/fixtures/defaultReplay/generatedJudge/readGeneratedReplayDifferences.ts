import { isDeepStrictEqual } from 'node:util';

import { isArray } from '@winglet/common-utils/filter';

import { encodeReplayData } from '../encodeReplayData';
import type { GeneratedReplayMismatch } from './readGeneratedReplayChecks';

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
    const differences = [...readDifferences(row, property)];
    return differences.length ? differences : [{ ...row, actual: encodeReplayData(actual), expected: encodeReplayData(expected) }];
  });
}

/** @param row - Compared operands at this path. @param property - Decode structural capture leaves. */
function* readDifferences(row: GeneratedReplayDifference, property: boolean): Iterable<GeneratedReplayDifference> {
  const { actual, expected, path } = row;
  if (isDeepStrictEqual(actual, expected)) return;
  if (property && /^\/\d+\/1$/.test(path) && typeof actual === 'string' && typeof expected === 'string') {
    yield* readDifferences({ ...row, actual: JSON.parse(actual), expected: JSON.parse(expected) }, false);
    return;
  }
  if (isArray(actual) && isArray(expected)) {
    if (actual.length !== expected.length)
      yield { ...row, path: path + '/length', actual: actual.length, expected: expected.length };
    for (let index = 0; index < Math.max(actual.length, expected.length); index++) {
      if (!(index in actual) || !(index in expected)) {
        if ((index in actual) !== (index in expected))
          yield { ...row, path: path + '/' + index, actual: index in actual ? ['present', encodeOperand(actual[index])] : ['absent'],
            expected: index in expected ? ['present', encodeOperand(expected[index])] : ['absent'] };
      } else yield* readDifferences({ ...row, actual: actual[index], expected: expected[index], path: path + '/' + index }, property);
    }
    return;
  }
  yield { ...row, actual: encodeOperand(actual), expected: encodeOperand(expected) };
}

/** @param value - An operand. @returns Scalars as read and structured operands in the replay encoding. */
function encodeOperand(value: unknown): unknown {
  if (!value || (typeof value !== 'object' && typeof value !== 'function')) return value;
  // Tagged arrays in replay captures already encode Maps, Sets, objects and functions.
  if (isArray(value) && typeof value[0] === 'string' &&
    ['object', 'dictionary', 'array', 'map', 'set', 'date', 'regexp', 'error', 'ref', 'opaque', 'callable'].includes(value[0]))
    return value;
  return isArray(value) ? value.map(encodeOperand) : encodeReplayData(value);
}
