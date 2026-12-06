import { isDeepStrictEqual } from 'node:util';

import { isArray } from '@winglet/common-utils/filter';

import type { GeneratedReplayDifference } from '../readGeneratedReplayDifferences';
import { encodeDifferenceOperand } from './encodeDifferenceOperand';

/** @param row - Compared operands at this path. @param property - Decode structural capture leaves. */
export function* readDifferingOperands(row: GeneratedReplayDifference, property: boolean): Iterable<GeneratedReplayDifference> {
  const { actual, expected, path } = row;
  if (isDeepStrictEqual(actual, expected)) return;
  if (property && /^\/\d+\/1$/.test(path) && typeof actual === 'string' && typeof expected === 'string') {
    yield* readDifferingOperands({ ...row, actual: JSON.parse(actual), expected: JSON.parse(expected) }, false);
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
      } else yield* readDifferingOperands({ ...row, actual: actual[index], expected: expected[index], path: path + '/' + index }, property);
    }
    return;
  }
  yield { ...row, actual: encodeDifferenceOperand(actual), expected: encodeDifferenceOperand(expected) };
}
