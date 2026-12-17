import { isArray } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { FormErrorCode } from '../../../../../errors';
import type { AnalysisContext } from '../types/analysis';
import type { BlueprintExpression } from '../../../structures/blueprint';
import { throwBlueprintError } from '../utils/diagnostics/throwBlueprintError';
import { EXPRESSION_CONTROL_KEYS } from '../utils/expressions/expressionControlKeys';
import {
  createDynamicFunction,
  substituteDependencyPaths,
} from './createDynamicFunction';
import { getPathManager } from './getPathManager';
import { recognizeEqualityExpression } from './recognizeEqualityExpression';
import { createEqualityEvaluator } from './utils/createEqualityEvaluator';
import { hasCompleteExpressionReads } from './utils/hasCompleteExpressionReads';
import { validateBlueprintDependency } from './utils/validateBlueprintDependency';
import { visitControlGroups } from './utils/visitControlGroups';

/**
 * Compile authored control expressions while preserving relative dependency paths.
 * @param context - Completed graph and invocation-owned diagnostic options
 * @returns Owned compiled descriptors, frozen in development; no expression is executed
 */
export const compileBlueprintExpressions = (
  context: AnalysisContext,
): readonly BlueprintExpression[] => {
  const expressions: BlueprintExpression[] = [];
  visitControlGroups(context.nodes, (groupControls, groupPath) => {
    const watch = groupControls.watch;
    if (watch !== undefined) {
      const paths = isArray(watch) ? watch : [watch];
      for (let path = 0; path < paths.length; path++)
        validateBlueprintDependency(
          context,
          paths[path],
          appendSegment(groupPath, CONTROL_KEY.watch),
        );
    }
    for (
      let keyIndex = 0;
      keyIndex < EXPRESSION_CONTROL_KEYS.length;
      keyIndex++
    ) {
      const key = EXPRESSION_CONTROL_KEYS[keyIndex];
      const source = groupControls[key];
      if (typeof source !== 'string') continue;
      const schemaPath = appendSegment(groupPath, key);
      const manager = getPathManager();
      let evaluate;
      let equality;
      try {
        const prepared = substituteDependencyPaths(manager, source);
        const paths = manager.get();
        equality =
          paths.length === 1
            ? recognizeEqualityExpression(source, paths, prepared)
            : undefined;
        evaluate = equality
          ? createEqualityEvaluator(equality.literals)
          : key === CONTROL_KEY.derived
            ? createDynamicFunction(manager, key, source, false, prepared)
            : createDynamicFunction(manager, key, source, true, prepared);
      } catch (cause) {
        throwBlueprintError(
          FormErrorCode.CreateDynamicFunction,
          schemaPath,
          { cause, expression: source },
          context.options,
        );
      }
      if (!evaluate) continue;
      const dependencies = [...manager.get()];
      for (let path = 0; path < dependencies.length; path++)
        validateBlueprintDependency(
          context,
          dependencies[path],
          schemaPath,
        );
      const compiled: BlueprintExpression = {
        schemaPath,
        dependencies,
        evaluate,
        ...(key === CONTROL_KEY.active && equality ? { equality } : {}),
      };
      Object.defineProperty(compiled, 'hasCompleteReads', {
        value:
          (context.capabilities.hasDerive || key === CONTROL_KEY.active) &&
          hasCompleteExpressionReads(source),
      });
      if (process.env.NODE_ENV !== 'production') {
        Object.freeze(dependencies);
        Object.freeze(compiled);
      }
      expressions.push(compiled);
    }
  });
  return process.env.NODE_ENV !== 'production'
    ? Object.freeze(expressions)
    : expressions;
};
