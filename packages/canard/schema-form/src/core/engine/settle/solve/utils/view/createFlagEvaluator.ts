import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  PointerOperator,
  readPointerSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type {
  BlueprintExpression,
  PropertyDeclaration,
} from '../../../../blueprint';
import type { InstanceId } from '../../../types/address';
import type { FormContext } from '../../../types/modelData';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import { readOutput } from '../../../utils/readings/readOutput';
import type { ProjectedField } from '../../types/projectedField';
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
  /**
   * Name each outcome by its host's lifetime once the walk is complete, since a host the walk
   * creates is published only after its own flags are read.
   * @param instances - Lifetimes by pointer, read through the completed walk's results
   * @returns Outcomes in evaluation order, a success included so that it clears an earlier failure;
   * an outcome whose host has no lifetime is not reported
   * @throws Error when a failed flag's host has no live occurrence in the projected tree
   */
  readonly readEvaluations: (
    instances: Pick<ReadonlyMap<string, InstanceId>, 'get'>,
  ) => DeclarationEvaluation[];
}

/**
 * Create the flag evaluator of one completed solution.
 * @param root - Solution with published output and typed host addresses
 * @param context - Form context of the same solution
 * @param expressions - Compiled controls by authored schema path
 * @returns Evaluator whose outcomes the caller reports with the solution
 */
export const createFlagEvaluator = (
  root: ProjectedField,
  context: FormContext,
  expressions: ReadonlyMap<string, BlueprintExpression>,
): FlagEvaluator => {
  const results = new Map<string, boolean | undefined>();
  const outcomes: {
    schemaPath: string;
    host: string;
    declaration: PropertyDeclaration;
    error: SchemaFormError | undefined;
  }[] = [];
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
    if (expression) outcomes.push({ schemaPath, host, declaration, error });
    return value;
  };
  const readEvaluations: FlagEvaluator['readEvaluations'] = (instances) =>
    outcomes.flatMap<DeclarationEvaluation>(({ schemaPath, host, declaration, error }) => {
      const instance = instances.get(host);
      if (instance === undefined) return [];
      const evaluation = { declaration: schemaPath, instance };
      if (!error) return [{ ...evaluation, error }];
      const field = findProjectedField(root, host);
      if (!field) throw new Error(`Missing flag occurrence at ${host}`);
      return [{
        ...evaluation,
        error,
        reportingDeclaration: declaration,
        occurrence: field.source.path,
      }];
    });
  return { evaluate, readEvaluations };
};
