import { bindCompletedFlags } from './utils/bindCompletedFlags';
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
import type { FlagInvocation } from './FlagInvocation';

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
  readonly replay: (attempt: Omit<FlagInvocation, 'first' | 'context' | 'reads'>) => FlagInvocation;
  /** Append a proof range to ordered reports without reopening its invocations. */
  readonly share: (read: () => Iterable<DeclarationEvaluation>) => void;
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
  record: (attempt: FlagInvocation) => void = () => undefined,
): FlagEvaluator => {
  const results = new Map<string, { value: boolean | undefined }>();
  const completed = new Map<string, Pick<FlagInvocation, 'context' | 'proof' | 'reads'> & {
    value: boolean | undefined;
  }>();
  const evaluations: (DeclarationEvaluation | (() => Iterable<DeclarationEvaluation>))[] = [];
  /**
   * Evaluate or reuse one decision while publishing its first occurrence's report.
   * @param schemaPath - Authored address of the presentation invocation
   * @param host - Resolved input anchor
   * @param declaration - Actual reporting declaration at this occurrence
   * @param previous - Certified pure success on the selected predecessor
   * @returns The result and proof for the version being solved.
   */
  const attempt = (
    schemaPath: string,
    host: string,
    declaration: PropertyDeclaration,
    previous?: FlagAttempt['proof'],
  ) => {
    const key = JSON.stringify([host, schemaPath]);
    const known = completed.get(key);
    if (known) return { ...known, first: false };
    const expression = expressions.get(schemaPath);
    const instance = instances.get(host);
    let value: boolean | undefined;
    let error: SchemaFormError | undefined;
    let proof: FlagAttempt['proof'];
    let readsContext = false;
    const addresses: { path: string }[] = [];
    if (expression)
      try {
        const reads = expression.dependencies.map((dependency) => {
          const path = resolvePointer(host, dependency);
          const readsContextHere = readPointerSegment(path, 0) === PointerOperator.Context;
          readsContext ||= readsContextHere;
          addresses.push({ path });
          return { path, value: readsContextHere ? context : readOutput(root.output, path) };
        });
        value = previous && previous.instance === instance && previous.expression === expression &&
          previous.reads.length === reads.length &&
          reads.every(({ path, value }, index) => path === previous.reads[index]?.path &&
            Object.is(value, previous.reads[index]?.value))
          ? previous.result : Boolean(expression.evaluate(reads.map(({ value }) => value)));
        if (instance !== undefined && expression.equality && !readsContext)
          proof = { expression, instance, reads, result: value };
      } catch (cause) {
        error = new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          `State key expression failed at ${schemaPath}`,
          { path: host, schemaPath, cause },
        );
      }
    const observed = { value, proof, context: readsContext, reads: addresses };
    completed.set(key, observed);
    results.set(key, { value });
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
    return { ...observed, first: true };
  };
  return {
    evaluate(schemaPath, host, declaration) {
      if (!expressions.has(schemaPath)) return undefined;
      const { value, ...observed } = attempt(schemaPath, host, declaration);
      record({ schemaPath, host, declaration, ...observed });
      return value;
    },
    replay({ schemaPath, host, declaration, proof }) {
      const { proof: current, context, first, reads } = attempt(schemaPath, host, declaration, proof);
      return { schemaPath, host, declaration, proof: current, context, first, reads };
    },
    share(read) { evaluations.push(read); },
    read: bindCompletedFlags(results),
    get evaluations() {
      const ordered: DeclarationEvaluation[] = [];
      for (const result of evaluations)
        if (typeof result === 'function') for (const evaluation of result()) ordered.push(evaluation);
        else ordered.push(result);
      return ordered;
    },
  };
};
