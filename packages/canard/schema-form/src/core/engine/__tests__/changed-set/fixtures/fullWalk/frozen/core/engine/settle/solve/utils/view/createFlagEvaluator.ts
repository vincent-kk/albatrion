// Frozen for judge W from src/core/engine/settle/solve/utils/view/createFlagEvaluator.ts at 544b08ba1.
import { FormErrorCode } from '../../../../../../errors/constants/FormErrorCode';
import { SchemaFormError } from '../../../../../../errors/classes/SchemaFormError';
import { PointerOperator } from '../../../../../../helpers/jsonPointer/constants/PointerOperator';
import { readPointerSegment } from '../../../../../../helpers/jsonPointer/utils/readPointerSegment';
import { resolvePointer } from '../../../../../../helpers/jsonPointer/utils/resolvePointer';

import type {
  BlueprintExpression,
  PropertyDeclaration,
} from '@/schema-form/core/engine/blueprint';
import type { InstanceId } from '@/schema-form/core/engine/settle/types/address';
import type { FormContext } from '@/schema-form/core/engine/settle/types/modelData';
import type { DeclarationEvaluation } from '@/schema-form/core/engine/settle/types/settlementFailure';
import { readOutput } from '../../../utils/readings/readOutput';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import { findProjectedField } from '../projection/findProjectedField';

/** Evaluator of one solution's flag expressions and the outcomes it produced. */
export interface FlagEvaluator {
  /**
   * Evaluate a flag expression at its host, at most once per host and schema path.
   * @param schemaPath - Authored address of the flag control
   * @param host - Concrete pointer that anchors the expression's relative reads
   * @param declaration - Authored contribution owning the flag
   * @returns Truth of the result, or undefined when the expression threw or is not compiled
   */
  readonly evaluate: (
    schemaPath: string,
    host: string,
    declaration: PropertyDeclaration,
  ) => boolean | undefined;
  /** Outcomes in evaluation order, a success included so that it clears an earlier failure. */
  readonly evaluations: readonly DeclarationEvaluation[];
}

/**
 * Create the flag evaluator of one completed solution.
 * @param root - Solution with published output and typed host addresses
 * @param context - Form context of the same solution
 * @param expressions - Compiled controls by authored schema path
 * @param instances - Lifetimes by pointer, holding each host before its targets are read
 * @returns Evaluator whose outcomes the caller reports with the solution
 */
export const createFlagEvaluator = (
  root: ProjectedField,
  context: FormContext,
  expressions: ReadonlyMap<string, BlueprintExpression>,
  instances: ReadonlyMap<string, InstanceId>,
): FlagEvaluator => {
  const results = new Map<string, boolean | undefined>();
  const evaluations: DeclarationEvaluation[] = [];
  const evaluate: FlagEvaluator['evaluate'] = (schemaPath, host, declaration) => {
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
                : readOutput(root.output, path);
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
    if (expression && instance !== undefined) {
      const evaluation = { declaration: schemaPath, instance };
      if (error) {
        const field = findProjectedField(root, host);
        if (!field) throw new Error(`Missing flag occurrence at ${host}`);
        evaluations.push({
          ...evaluation,
          error,
          reportingDeclaration: declaration,
          occurrence: field.source.path,
        });
      } else evaluations.push({ ...evaluation, error });
    }
    return value;
  };
  return { evaluate, evaluations };
};
