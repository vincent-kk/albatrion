import { isPlainObject } from '@winglet/common-utils/filter';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ModelData } from '../../../types/modelData';
import type { BoundGate } from '../../types/boundGate';
import type { GateCell, GateProof } from '../../types/checkpointRegister';
import { GateProofField } from '../../types/checkpointRegister';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { readProjectionOutput } from '../projection/readProjectionOutput';
import { isGateSelected } from './isGateSelected';
import { readGateEvidence } from './evaluateCondition/readGateEvidence';
import { readSelectedHostLifetime } from './evaluateCondition/readSelectedHostLifetime';
import { readsFreshGateValue } from './evaluateCondition/readsFreshGateValue';
import { readConditionInput } from './readConditionInput';

/** Condition register outcome from one actual evaluation. */
export interface ConditionOutcome {
  /** Decision before branch polarity, or neither branch on failure or no predicate. */
  readonly value?: boolean;
  /** Failure of this invocation, if it threw. */
  readonly error?: SchemaFormError;
  /** Evidence supplied by a successful calculation. */
  readonly proof?: GateProof;
  /** This evidence consumes a reference assigned by the canonical cursor. */
  readonly hasFreshInputs?: true;
}

/**
 * Invoke one condition with the currently published inputs at its occurrence.
 * @param state - Current working projection state
 * @param occurrence - Bound condition invocation
 * @param root - Current projection and publication
 * @param previous - This occurrence's last installed result and evidence
 * @param requireProof - Only compare evidence, leaving an unproven evaluation to its canonical sweep
 * @returns Latest result, or undefined if prerequisites suppress evaluation
 */
export const evaluateCondition = (
  state: ProjectionState,
  occurrence: BoundGate,
  root: ProjectedField,
  previous?: GateCell,
  requireProof = false,
): ConditionOutcome | undefined => {
  const checked = occurrence.admission && new Map<BoundGate, boolean>();
  const isAdmitted = ({ prerequisites }: BoundGate) =>
    prerequisites.every((gate) => isGateSelected(state, gate, checked));
  if (
    !(occurrence.admission
      ? occurrence.admission.alternatives.some(isAdmitted)
      : isAdmitted(occurrence))
  )
    return undefined;
  const { gate } = occurrence;
  const decide = (
    readings: readonly unknown[],
    evaluate: () => boolean | undefined,
    readsFreshInputs: boolean,
  ): ConditionOutcome | undefined => {
    const proof = readGateEvidence(state, occurrence, root, readings);
    const held = previous?.proof;
    const instance = held && (held[GateProofField.HostInstance] ?? readSelectedHostLifetime(
      state.layoutRelation?.candidate?.pages, held[GateProofField.HostSlot], held[GateProofField.HostTemplate],
    ));
    return held && held.length === proof.length &&
      proof.every((fact, index) => Object.is(fact, index === GateProofField.HostInstance ? instance : held[index]))
      ? { value: previous.value, proof: held, hasFreshInputs: previous.hasFreshInputs }
      : requireProof ? undefined
        : { value: evaluate(), proof, ...(readsFreshInputs && { hasFreshInputs: true }) };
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
        const host = readProjectionOutput(root, occurrence.host);
        return decide([host], () => state.input.predicate?.(condition, host, gate),
          state.input.predicate !== undefined && readsFreshGateValue(root, undefined, occurrence.host, host));
      }
      const view = Object.fromEntries(
        occurrence.ifNames.flatMap((name, index) => {
          const value = readConditionInput(root, occurrence, occurrence.reads[index]);
          return value === undefined ? [] : [[name, value]];
        }),
      );
      const readsFreshInputs = state.input.predicate !== undefined && occurrence.ifNames.some(
        (name, index) => readsFreshGateValue(root, occurrence, occurrence.reads[index], view[name]),
      );
      return decide(Object.entries(view).flat(), () => state.input.predicate?.(condition, view, gate),
        readsFreshInputs);
    }
    const values = occurrence.reads.map((path) =>
      readPointerSegment(path, 0) === PointerOperator.Context
        ? state.input.context
        : readConditionInput(root, occurrence, path),
    );
    if (gate.kind === 'discriminator')
      return decide(values, () =>
        !gate.condition.isKindUnreachable && gate.condition.values.includes(values[0]),
        false,
      );
    return decide(values, () =>
      occurrence.expression
        ? Boolean(occurrence.expression.evaluate(values))
        : gate.condition === true,
      values.some((value, index) => readsFreshGateValue(root, occurrence, occurrence.reads[index], value)),
    );
  } catch (cause) {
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
