import { isReactComponent } from '@winglet/react-utils/filter';

import type { FieldInputMap } from '@/schema-form/types';

import type { NormalizedFieldInputDefinition } from '../type';
import { fieldInputTestFnFactory } from './fieldInputTestFnFactory';
import { hasWildcardPath } from './hasWildcardPath';
import { pathExactMatchFnFactory } from './pathExactMatchFnFactory';
import { pathPatternMatchFnFactory } from './pathPatternMatchFnFactory';
import { withFieldInputErrorBoundary } from './withFieldInputErrorBoundary';

/**
 * Normalizes field input map.
 * @param fieldInputMap - Field input map
 * @returns Normalized field input definitions
 */
export const normalizeFieldInputMap = (
  fieldInputMap?: FieldInputMap,
): NormalizedFieldInputDefinition[] => {
  if (!fieldInputMap) return [];
  const result: NormalizedFieldInputDefinition[] = [];
  const keys = Object.keys(fieldInputMap);
  for (let index = 0, innerIndex = keys[0], nextIndex = keys.length; index < nextIndex; index++, innerIndex = keys[index]) {
    const Component = fieldInputMap[innerIndex];
    if (!isReactComponent(Component)) continue;
    if (innerIndex.startsWith('^'))
      result.push({
        test: pathPatternMatchFnFactory(innerIndex),
        Component: withFieldInputErrorBoundary(Component),
      });
    else if (hasWildcardPath(innerIndex))
      result.push({
        test: fieldInputTestFnFactory(innerIndex),
        Component: withFieldInputErrorBoundary(Component),
      });
    else
      result.push({
        test: pathExactMatchFnFactory(innerIndex),
        Component: withFieldInputErrorBoundary(Component),
      });
  }
  return result;
};
