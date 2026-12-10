import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { isLoadScope } from '../../../../../utils/loadProtection/isLoadScope';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import { verifyTrace } from '../../../../../../utils/trace/verifyTrace';
import type { DerivedResult } from '../../../../types/derivedResult';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { findProjectedField } from '../../../projection/findProjectedField';
import { isAtOrBelow } from '../../../selection/isAtOrBelow';
import { readEquationInputs } from '../../readEquationInputs';
import type { RegisterCell } from '../../../../types/checkpointRegister';

/**
 * Verify that a cached held computation is the next canonical register: the cell belongs to this
 * field's slot and declaration (key), the lifetime was live and its memory key equals the held key
 * (the derivation's staleness rule), no whole write invalidated an ancestor (mark), and the reads
 * `evaluateDerived` made for the held result (strategy, `held`, outside both load scopes) and the
 * key's inputs are the same objects or primitives (`verifyTrace`).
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
    !sameModelValue(input.memory.get(instance)?.derivedKey, held.key) ||
    !verifyTrace([held.strategy, held.value, false, false], [
      field.strategy, field.held,
      isLoadScope(field.openingLoad, rule.source.path), isLoadScope(input.load, rule.source.path),
    ]) ||
    input.invalidatedAncestors.some((path) => {
      const pointer = path.reduce<string>(appendSegment, '');
      return pointer !== field.pointer && isAtOrBelow(pointer, field.pointer);
    })
  ) return undefined;
  const tuple = readEquationInputs(state, equation, root);
  const actual = tuple[2];
  return Array.isArray(actual) && verifyTrace(held.key.inputs, actual)
    ? tuple
    : undefined;
}
