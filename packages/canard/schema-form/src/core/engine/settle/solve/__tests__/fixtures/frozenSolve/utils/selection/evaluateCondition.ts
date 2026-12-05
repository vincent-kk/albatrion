// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isPlainObject } from '@winglet/common-utils/filter';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ModelData } from '../../../../../../types/modelData';
import { readOutput } from '../../../../../../utils/readings/readOutput';
import type { BoundGate } from '../../../../../types/boundGate';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { gateCallOracle } from '../../../generalSchedule/gateCallOracle';
import { frozenGateBinding } from './frozenGateBinding';
import { isGateSelected } from './isGateSelected';
import { readConditionInput } from './readConditionInput';

/** Condition register outcome from one actual evaluation. */
export interface ConditionOutcome {
  /** Decision before branch polarity, or neither branch on failure or no predicate. */
  readonly value?: boolean;
  /** Failure of this invocation, if it threw. */
  readonly error?: SchemaFormError;
}

/**
 * Invoke one condition with the currently published inputs at its occurrence.
 * @param state - Current working projection state
 * @param occurrence - Bound condition invocation
 * @param root - Current projection and publication
 * @returns Latest result, or undefined if prerequisites suppress evaluation
 */
export const evaluateCondition = (
  state: ProjectionState,
  occurrence: BoundGate,
  root: ProjectedField,
): ConditionOutcome | undefined => {
  const { results, present } = gateCallOracle;
  const { key } = occurrence;
  present?.add(key);
  const checked = occurrence.admission && new Map<BoundGate, boolean>();
  const isAdmitted = ({ prerequisites }: BoundGate) =>
    prerequisites.every((gate) => isGateSelected(state, gate, checked));
  if (
    !(occurrence.admission
      ? occurrence.admission.alternatives.some(isAdmitted)
      : isAdmitted(occurrence))
  ) {
    results?.delete(key);
    return undefined;
  }
  const { gate } = occurrence;
  const compare = (
    inputs: readonly unknown[],
    evaluate: () => ConditionOutcome,
  ): ConditionOutcome => {
    if (!results) return evaluate();
    const facts = [...frozenGateBinding(state, occurrence, root), ...inputs];
    const previous = results.get(key);
    const holder = previous?.facts[0];
    const lifetime = previous?.facts[1] ??
      (typeof holder === 'string' ? gateCallOracle.births?.get(holder) : undefined);
    if (
      previous?.facts.length === facts.length &&
      facts.every((fact, index) => Object.is(fact, index === 1 ? lifetime : previous.facts[index]))
    )
      return previous.outcome;
    const outcome = evaluate();
    results.set(key, { facts, outcome });
    return outcome;
  };
  try {
    if (gate.kind === 'if') {
      const { condition } = gate;
      if (
        typeof condition !== 'boolean' &&
        !isPlainObject<Readonly<Record<string, ModelData>>>(condition)
      )
        return {};
      if (occurrence.ifNames === undefined) {
        const host = readOutput(root.output, occurrence.host);
        return compare([host], () => ({
          value: state.input.predicate?.(condition, host, gate),
        }));
      }
      const named = Object.fromEntries(
        occurrence.ifNames.flatMap((name, index) => {
          const value = readConditionInput(root, occurrence, occurrence.reads[index]);
          return value === undefined ? [] : [[name, value]];
        }),
      );
      return compare(Object.entries(named).flat(), () => ({
        value: state.input.predicate?.(condition, named, gate),
      }));
    }
    const values = occurrence.reads.map((path) =>
      readPointerSegment(path, 0) === PointerOperator.Context
        ? state.input.context
        : readConditionInput(root, occurrence, path),
    );
    if (gate.kind === 'discriminator')
      return compare(values, () => ({
        value:
          !gate.condition.isKindUnreachable &&
          gate.condition.values.includes(values[0]),
      }));
    return compare(values, () => ({
      value: occurrence.expression
        ? Boolean(occurrence.expression.evaluate(values))
        : gate.condition === true,
    }));
  } catch (cause) {
    results?.delete(key);
    const code =
      gate.kind === 'if'
        ? FormErrorCode.GuardFailed
        : FormErrorCode.ExpressionThrew;
    return {
      error: new SchemaFormError(
        code,
        `Gate evaluation failed at ${gate.schemaPath}`,
        {
          cause,
          path: occurrence.host,
          schemaPath: gate.schemaPath,
          ...(occurrence.rawTarget !== undefined && {
            targetPath: occurrence.rawTarget,
          }),
        },
      ),
    };
  }
};
