import { isDeepStrictEqual } from 'node:util';

import { isArray } from '@winglet/common-utils/filter';

import type { GeneratedReplayDifference } from '../readGeneratedReplayDifferences';
import { encodeDifferenceOperand } from './encodeDifferenceOperand';

/**
 * @param value - Compared or encoded operand
 * @returns Whether the operand can be descended by JSON pointer
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && Object.getPrototypeOf(value) === Object.prototype;
}

/**
 * Yield operand differences down to array entries or plain record keys.
 * @param row - Compared operands at the current channel and escaped pointer
 * @param property - Decode JSON strings at structural capture entries
 * @param descendRecords - Traverse plain records to expose their missing keys or unequal values
 * @returns An ordered iterator of unequal operands and their exact paths
 */
export function* readDifferingOperands(row: GeneratedReplayDifference, property: boolean, descendRecords?: true): IterableIterator<GeneratedReplayDifference> {
  const { actual, expected, path } = row;
  if (isDeepStrictEqual(actual, expected)) return;
  if (property && /^\/\d+\/1$/.test(path) && typeof actual === 'string' && typeof expected === 'string') {
    yield* readDifferingOperands({ ...row, actual: JSON.parse(actual), expected: JSON.parse(expected) }, false, descendRecords);
    return;
  }
  if (isArray(actual) && isArray(expected)) {
    if (actual.length !== expected.length)
      yield { ...row, path: path + '/length', actual: actual.length, expected: expected.length };
    for (let index = 0; index < Math.max(actual.length, expected.length); index++) {
      if (!(index in actual) || !(index in expected)) {
        if ((index in actual) !== (index in expected))
          yield { ...row, path: path + '/' + index, actual: index in actual ? ['present', encodeDifferenceOperand(actual[index])] : ['absent'],
            expected: index in expected ? ['present', encodeDifferenceOperand(expected[index])] : ['absent'] };
      } else yield* readDifferingOperands({ ...row, actual: actual[index], expected: expected[index], path: path + '/' + index }, property, descendRecords);
    }
    return;
  }
  if (descendRecords && isRecord(actual) && isRecord(expected)) {
    for (const key of new Set([...Object.keys(actual), ...Object.keys(expected)])) {
      const childPath = path + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1');
      if ((key in actual) !== (key in expected))
        yield { ...row, path: childPath, actual: key in actual ? ['present', encodeDifferenceOperand(actual[key])] : ['absent'],
          expected: key in expected ? ['present', encodeDifferenceOperand(expected[key])] : ['absent'] };
      else yield* readDifferingOperands({ ...row, path: childPath, actual: actual[key], expected: expected[key] }, property, descendRecords);
    }
    return;
  }
  yield { ...row, actual: encodeDifferenceOperand(actual), expected: encodeDifferenceOperand(expected) };
}
