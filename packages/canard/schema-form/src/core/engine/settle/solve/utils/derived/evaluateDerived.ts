import { EMPTY_OBJECT } from '@winglet/common-utils/constant';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  PointerOperator,
  appendSegment,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import { fillProtectedValue } from '../../../utils/loadProtection/fillProtectedValue';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { readProtectedValue } from '../../../utils/loadProtection/readProtectedValue';
import {
  CYCLIC_INPUT,
  copyCallerInput,
} from '../../../utils/writes/copyCallerInput';
import type { BoundDerived } from '../../types/boundDerived';
import type { CertifiedInstalledFormula } from '../../types/certifiedInstalledFormula';
import type { DerivedResult } from '../../types/derivedResult';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { findProjectedField } from '../projection/findProjectedField';
import { readProjectedProtectionTypes } from '../projection/readProjectedProtectionTypes';
import { readProjectionOutput } from '../projection/readProjectionOutput';
import { shareCompoundReadPages } from '../projection/compoundValue/shareCompoundReadPages';
import { isAtOrBelow } from '../selection/isAtOrBelow';
import { evaluateTupleElement } from './evaluateTupleElement';
import { sameDerivedReadKey } from './sameDerivedReadKey';

/**
 * Evaluate the winning stale formula with incoming memory held fixed.
 * @param state - Input staleness facts and local registers
 * @param rule - Bound authored formula occurrence
 * @param root - Complete current provisional projection
 * @returns Register value, no register for an unselected formula, or a held failure
 */
export const evaluateDerived = (
  state: ProjectionState & CertifiedInstalledFormula,
  rule: BoundDerived,
  root: ProjectedField,
): DerivedResult | undefined => {
  const field = findProjectedField(root, rule.pointer);
  if (
    field?.source.slot !== rule.source.slot ||
    field.derivedChoice?.schemaPath !== rule.expression.schemaPath
  )
    return undefined;
  const { input } = state;
  const read = (path: string): unknown =>
    readPointerSegment(path, 0) === PointerOperator.Context
      ? input.context
      : readProjectionOutput(root, path, true);
  const instance = field.source.instance;
  const prior = instance === undefined ? undefined : input.memory.get(instance)?.derivedKey;
  const declaration = rule.expression.schemaPath;
  const inputs = rule.reads.map(read);
  if (state.installedFormulaSlot === rule.source.slot && prior?.declaration === declaration)
    for (const [ordinal, value] of inputs.entries())
      if (readPointerSegment(rule.reads[ordinal], 0) !== PointerOperator.Context)
        shareCompoundReadPages(prior.inputs[ordinal], value);
  const key =
    prior?.declaration === declaration &&
    prior.inputs.length === inputs.length &&
    inputs.every((value, index) => Object.is(value, prior.inputs[index]))
      ? prior
      : { declaration, inputs };
  const { strategy } = field;
  const held = { key, value: field.held, isFormula: false, strategy };
  const stale =
    instance === undefined ||
    !input.previouslyLiveInstances.has(instance) ||
    !sameDerivedReadKey(prior, key) ||
    input.invalidatedAncestors.some((path) => {
      const pointer = path.reduce<string>(appendSegment, '');
      return pointer !== field.pointer && isAtOrBelow(pointer, field.pointer);
    });
  const load = isLoadScope(field.openingLoad, field.source.path)
    ? field.openingLoad
    : isLoadScope(input.load, field.source.path)
      ? input.load
      : undefined;
  const readTypes = readProjectedProtectionTypes(root);
  const protectedValue = readProtectedValue(load, field.source.path, readTypes);
  const defersToDefault =
    !input.disableAutomaticWrites &&
    load !== undefined &&
    protectedValue === undefined &&
    (instance === undefined || !input.refusedDefaults?.has(instance)) &&
    field.defaultChoice?.rule.value !== undefined;
  if (defersToDefault)
    return {
      ...held,
      isInitialHold: true,
      value: fillProtectedValue(
        load,
        field.source.path,
        undefined,
        field.template,
        readTypes,
      ).value,
    };
  if (!stale || input.disableAutomaticWrites) return held;
  try {
    const inputs = rule.arguments.map(read);
    const returned: unknown = rule.element
      ? evaluateTupleElement(state, rule, rule.element, inputs)
      : rule.expression.evaluate(inputs);
    const proposal =
      protectedValue === undefined
        ? copyCallerInput(returned, field.template)
        : undefined;
    if (proposal === CYCLIC_INPUT)
      return { ...held, evaluation: { refusedValuePath: field.pointer } };
    const value =
      load && proposal !== undefined
        ? fillProtectedValue(
            load,
            field.source.path,
            proposal,
            field.template,
            readTypes,
          ).value
        : proposal;
    return {
      key,
      value: value === undefined ? held.value : value,
      isFormula: value !== undefined,
      strategy,
      evaluation: EMPTY_OBJECT,
    };
  } catch (cause) {
    return {
      ...held,
      evaluation: {
        error: new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          `Derive expression failed at ${key.declaration}`,
          {
            cause,
            path: rule.reportPointer,
            schemaPath: key.declaration,
          },
        ),
      },
    };
  }
};
