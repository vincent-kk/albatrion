// Frozen from 5d8267fd8 for the independent Solve oracle.
import {
  isArray,
  isEmptyArray,
  isEmptyPlainObject,
} from '@winglet/common-utils/filter';

import { omitTrailingEmptyArray } from '../../../../../../../behaviors/index';
import type { StaticChoices } from '../../../../../../../types/staticChoices';
import type { ModelValue } from '../../../../../../types/modelData';

/**
 * Apply the field's output masks to its locally interpreted value.
 * @param value - Assembly before the field's own projection options
 * @param choices - Selected options, with ordinary defaults for absent keys
 * @param isRoot - Whether to preserve an empty compound value
 * @returns Published field value or absence
 */
export const projectValue = (
  value: ModelValue,
  choices: StaticChoices,
  isRoot: boolean,
): ModelValue => {
  const candidate =
    choices.omitTrailingEmpty && isArray(value)
      ? omitTrailingEmptyArray(value.slice())
      : value;
  if (
    choices.omitEmpty &&
    (candidate === '' ||
      (!isRoot && (isEmptyArray(candidate) || isEmptyPlainObject(candidate))))
  )
    return undefined;
  return isArray(candidate) ? candidate : value;
};
