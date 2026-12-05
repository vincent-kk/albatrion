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
import type { FlagAttempt } from './FlagAttempt';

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
  /** Replay a reached invocation using its prior proof and current query visibility. */
  readonly replay: (attempt: FlagAttempt, readDeclaration: () => PropertyDeclaration) => FlagAttempt;
  /** Read a completed invocation without interacting with its report. */
  readonly read: FlagEvaluator['evaluate'];
  /** Outcomes in evaluation order, a success included so that it clears an earlier failure. */
  readonly evaluations: readonly DeclarationEvaluation[];
}

/**
 * Create the flag evaluator of one completed solution.
 * @param root - Solution with published output and typed host addresses
 * @param context - Form context of the same solution
 * @param expressions - Compiled controls by authored schema path
 * @param instances - Lifetimes by pointer, holding each host before its targets are read
 * @param record - Observe invocation order from a visited occurrence
 * @returns Evaluator whose outcomes the caller reports with the solution
 */
export const createFlagEvaluator = (
  root: ProjectedField,
  context: FormContext,
  expressions: ReadonlyMap<string, BlueprintExpression>,
  instances: ReadonlyMap<string, InstanceId>,
  record: (attempt: FlagAttempt) => void = () => undefined,
): FlagEvaluator => {
  const results = new Map<string, { value: boolean | undefined; proof?: FlagAttempt['proof'] }>();
  const evaluations: DeclarationEvaluation[] = [];
  /**
   * Evaluate or reuse one decision while publishing its first occurrence's report.
   * @param schemaPath - Authored address of the presentation invocation
   * @param host - Resolved input anchor
   * @param declaration - Actual reporting declaration at this occurrence
   * @param previous - Certified pure success on the selected predecessor
   * @param readDeclaration - Current bound declaration when the attempt produces a report
   * @returns The result and proof for the version being solved.
   */
  const attempt = (
    schemaPath: string,
    host: string,
    declaration: PropertyDeclaration,
    previous?: FlagAttempt['proof'],
    readDeclaration?: () => PropertyDeclaration,
  ) => {
    const key = JSON.stringify([host, schemaPath]);
    const known = results.get(key);
    if (known) return known;
    const expression = expressions.get(schemaPath);
    const instance = instances.get(host);
    let value: boolean | undefined;
    let error: SchemaFormError | undefined;
    let proof: FlagAttempt['proof'];
    if (expression)
      try {
        const reads = expression.dependencies.map((dependency) => {
          const path = resolvePointer(host, dependency);
          const readsContext = readPointerSegment(path, 0) === PointerOperator.Context;
          return { path, readsContext, value: readsContext ? context : readOutput(root.output, path) };
        });
        value = previous && previous.instance === instance && previous.expression === expression &&
          previous.reads.length === reads.length &&
          reads.every(({ path, value }, index) => path === previous.reads[index]?.path &&
            Object.is(value, previous.reads[index]?.value))
          ? previous.result : Boolean(expression.evaluate(reads.map(({ value }) => value)));
        if (instance !== undefined && expression.equality && reads.every(({ readsContext }) => !readsContext))
          proof = { expression, instance, reads, result: value };
      } catch (cause) {
        error = new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          `State key expression failed at ${schemaPath}`,
          { path: host, schemaPath, cause },
        );
      }
    const observed = { value, proof };
    results.set(key, observed);
    if (expression && instance !== undefined) {
      const evaluation = { declaration: schemaPath, instance };
      if (error) {
        const field = findProjectedField(root, host);
        if (!field) throw new Error(`Missing flag occurrence at ${host}`);
        evaluations.push({
          ...evaluation,
          error,
          reportingDeclaration: readDeclaration?.() ?? declaration,
          occurrence: field.source.path,
        });
      } else evaluations.push({ ...evaluation, error });
    }
    return observed;
  };
  return {
    evaluate(schemaPath, host, declaration) {
      const { value, proof } = attempt(schemaPath, host, declaration);
      record({ schemaPath, host, declaration, proof });
      return value;
    },
    replay(prior, readDeclaration) {
      const { schemaPath, host, declaration, proof } = prior;
      return { ...prior, proof: attempt(schemaPath, host, declaration, proof, readDeclaration).proof };
    },
    read(schemaPath, host) {
      return results.get(JSON.stringify([host, schemaPath]))?.value;
    },
    evaluations,
  };
};
