import { isArray } from '@winglet/common-utils/filter';

import { JSONPointer as $, appendSegment } from '@/schema-form/helpers/jsonPointer';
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
import { turnDifference } from './utils/turnDifference';
import { mayWriteArguments } from './utils/mayWriteArguments';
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
      let differsFrom;
      let isWriting = false;
      try {
        const prepared = substituteDependencyPaths(manager, source);
        const paths = manager.get();
        equality =
          paths.length === 1
            ? recognizeEqualityExpression(source, paths, prepared)
            : undefined;
        const turned =
          key === CONTROL_KEY.active && !equality
            ? turnDifference(prepared)
            : undefined;
        const literals =
          turned === undefined
            ? undefined
            : recognizeEqualityExpression(source, paths, turned)?.literals;
        if (literals?.length === 1) differsFrom = literals;
        evaluate = equality
          ? createEqualityEvaluator(equality.literals)
          : key === CONTROL_KEY.derived
            ? createDynamicFunction(manager, key, source, false, prepared)
            : createDynamicFunction(manager, key, source, true, prepared);
        isWriting = mayWriteArguments(prepared, paths.includes($.Context));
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
        ...(differsFrom ? { differsFrom } : {}),
        ...(isWriting ? { mayWriteArguments: true } : {}),
      };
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
