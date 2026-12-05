import { appendSegment, PointerOperator, readPointerSegment } from '@/schema-form/helpers/jsonPointer';

import { isLoadScope } from '../../../../../utils/loadProtection/isLoadScope';
import type { DerivedResult } from '../../../../types/derivedResult';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { findProjectedField } from '../../../projection/findProjectedField';
import { rememberCompoundValue } from '../../../projection/compoundValue/rememberCompoundValue';
import { samePageBackedValue } from '../../../projection/compoundValue/samePageBackedValue';
import { sameDerivedReadKey } from '../../../derived/sameDerivedReadKey';
import { isAtOrBelow } from '../../../selection/isAtOrBelow';
import { readEquationInputs } from '../../readEquationInputs';
import type { RegisterCell } from '../../../../types/checkpointRegister';

/**
 * Verify that a cached held computation is the next canonical register.
 * @param state - Current inputs and registers supplied by completed predecessors
 * @param equation - Current occurrence aligned to the certificate
 * @param root - Canonical projection at this point in the schedule
 * @param cell - Immutable candidate held register of the same occurrence
 * @returns The canonical first tuple when the register can be substituted
 */
export function readHeldCertificate(
  state: ProjectionState,
  equation: Equation,
  root: ProjectedField,
  cell: Pick<RegisterCell<DerivedResult>, 'value'>,
): readonly unknown[] | undefined {
  if (equation.kind !== 'derived') return undefined;
  const { input } = state;
  const { rule } = equation;
  const field = findProjectedField(root, rule.pointer);
  const { value: held } = cell;
  const instance = field?.source.instance;
  if (
    !field ||
    field.source.slot !== rule.source.slot ||
    field.derivedChoice?.schemaPath !== rule.expression.schemaPath ||
    instance === undefined ||
    !input.previouslyLiveInstances.has(instance) ||
    held.strategy !== field.strategy ||
    !samePageBackedValue(rememberCompoundValue(held.value), rememberCompoundValue(field.held)) ||
    !sameDerivedReadKey(input.memory.get(instance)?.derivedKey, held.key) ||
    isLoadScope(field.openingLoad, rule.source.path) ||
    isLoadScope(input.load, rule.source.path) ||
    input.invalidatedAncestors.some((path) => {
      const pointer = path.reduce<string>(appendSegment, '');
      return pointer !== field.pointer && isAtOrBelow(pointer, field.pointer);
    })
  ) return undefined;
  const tuple = readEquationInputs(state, equation, root);
  const actual = tuple[2];
  if (!Array.isArray(actual) || actual.length !== held.key.inputs.length)
    return undefined;
  return actual.every((value, ordinal) =>
    readPointerSegment(rule.reads[ordinal], 0) === PointerOperator.Context
      ? Object.is(value, held.key.inputs[ordinal])
      : samePageBackedValue(held.key.inputs[ordinal], rememberCompoundValue(value)))
    ? tuple
    : undefined;
}
