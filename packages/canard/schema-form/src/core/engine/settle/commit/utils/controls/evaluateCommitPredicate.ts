import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintExpression } from '../../../../blueprint';
import { resolveDependencyPath } from '../../../../utils/paths/resolveDependencyPath';
import type { HandlerContext, SolvedBaseline } from '../../../types/solvedState';
import { readOutput } from '../../../utils/readings/readOutput';

/**
 * Evaluate a selected commit predicate on one frozen observation.
 * @param expression - Compiled pure predicate evaluated by the commit
 * @param context - Binding of the field occurrence that owns the predicate
 * @param observation - Complete solution supplying its published inputs
 * @param host - Pointer the relative reads resolve from: the declaring owner's, else the field's own
 * @returns Truth of the control's result
 */
export function evaluateCommitPredicate(
  expression: BlueprintExpression,
  context: HandlerContext,
  observation: SolvedBaseline,
  host: string = context.dataPath,
): boolean {
  const inputs = expression.dependencies.map((dependency) => {
    const path = resolveDependencyPath(host, dependency);
    return readPointerSegment(path, 0) === PointerOperator.Context
      ? observation.context
      : readOutput(observation.output, path);
  });
  return Boolean(expression.evaluate(inputs));
}
