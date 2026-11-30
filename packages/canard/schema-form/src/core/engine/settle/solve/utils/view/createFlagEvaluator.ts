import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  PointerOperator,
  readPointerSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintExpression } from '../../../../blueprint';
import type { InstanceId } from '../../../types/address';
import type { FormContext, ModelValue } from '../../../types/modelData';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import { readOutput } from '../../../utils/readings/readOutput';

/** Evaluator of one solution's flag expressions and the outcomes it produced. */
export interface FlagEvaluator {
  /**
   * Evaluate a flag expression at its host, at most once per host and schema path.
   * @param schemaPath - Authored address of the flag control
   * @param host - Concrete pointer that anchors the expression's relative reads
   * @returns Truth of the result, or undefined when the expression threw or is not compiled
   */
  readonly evaluate: (schemaPath: string, host: string) => boolean | undefined;
  /** Outcomes in evaluation order, a success included so that it clears an earlier failure. */
  readonly evaluations: readonly DeclarationEvaluation[];
}

/**
 * Create the flag evaluator of one completed solution.
 * @param output - Root output of the solution; flag expressions read only published output
 * @param context - Form context of the same solution
 * @param expressions - Compiled controls by authored schema path
 * @param instances - Lifetimes by pointer, holding each host before its targets are read
 * @returns Evaluator whose outcomes the caller reports with the solution
 */
export const createFlagEvaluator = (
  output: ModelValue,
  context: FormContext,
  expressions: ReadonlyMap<string, BlueprintExpression>,
  instances: ReadonlyMap<string, InstanceId>,
): FlagEvaluator => {
  const results = new Map<string, boolean | undefined>();
  const evaluations: DeclarationEvaluation[] = [];
  const evaluate = (schemaPath: string, host: string): boolean | undefined => {
    const key = JSON.stringify([host, schemaPath]);
    if (results.has(key)) return results.get(key);
    const expression = expressions.get(schemaPath);
    let value: boolean | undefined;
    let error: SchemaFormError | undefined;
    if (expression)
      try {
        value = Boolean(
          expression.evaluate(
            expression.dependencies.map((dependency) => {
              const path = resolvePointer(host, dependency);
              return readPointerSegment(path, 0) === PointerOperator.Context
                ? context
                : readOutput(output, path);
            }),
          ),
        );
      } catch (cause) {
        error = new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          `State key expression failed at ${schemaPath}`,
          { path: host, schemaPath, cause },
        );
      }
    results.set(key, value);
    const instance = instances.get(host);
    if (expression && instance !== undefined)
      evaluations.push({ declaration: schemaPath, instance, error });
    return value;
  };
  return { evaluate, evaluations };
};
