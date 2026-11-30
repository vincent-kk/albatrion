import { equals } from '@winglet/common-utils/object';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import {
  PointerOperator,
  appendSegment,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { ModelData } from '../../../types/modelData';
import { fillProtectedValue } from '../../../utils/operation/fillProtectedValue';
import { isLoadScope } from '../../../utils/operation/isLoadScope';
import { isModelValue } from '../../../utils/operation/isModelValue';
import { readOutput } from '../../../utils/operation/readOutput';
import { readProtectedValue } from '../../../utils/operation/readProtectedValue';
import type { BoundDerived } from '../../types/boundDerived';
import type { DerivedResult } from '../../types/derivedResult';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { findProjectedField } from '../projection/findProjectedField';
import { isAtOrBelow } from '../selection/isAtOrBelow';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedDefault } from '../selection/readSelectedDefault';

/**
 * Evaluate the winning stale formula with incoming memory held fixed.
 * @param state - Input staleness facts and local registers
 * @param rule - Bound authored formula occurrence
 * @param root - Complete current provisional projection
 * @returns Register value, no register for an unselected formula, or a held failure
 */
export const evaluateDerived = (
  state: ProjectionState,
  rule: BoundDerived,
  root: ProjectedField,
): DerivedResult | undefined => {
  const field = findProjectedField(root, rule.pointer);
  if (
    field?.source.slot !== rule.source.slot ||
    readSelectedControl(field.selected, 'derived')?.schemaPath !==
      rule.expression.schemaPath
  )
    return undefined;
  const { input } = state;
  const read = (path: string): ModelData =>
    readPointerSegment(path, 0) === PointerOperator.Context
      ? input.context
      : readOutput(root.output, path);
  const key = {
    declaration: rule.expression.schemaPath,
    inputs: rule.reads.map(read),
  };
  const instance = field.source.instance;
  const held = { key, value: field.held, isFormula: false };
  const stale =
    instance === undefined ||
    !input.previouslyLiveInstances.has(instance) ||
    !equals(input.memory.get(instance)?.derivedKey, key) ||
    input.invalidatedAncestors.some((path) => {
      const pointer = path.reduce<string>(appendSegment, '');
      return pointer !== field.pointer && isAtOrBelow(pointer, field.pointer);
    });
  const load = isLoadScope(input.load, field.source.path)
    ? input.load
    : undefined;
  const protectedValue = readProtectedValue(load, field.source.path);
  const defersToDefault =
    !input.disableAutomaticWrites &&
    load !== undefined &&
    protectedValue === undefined &&
    readSelectedDefault(field.selected)?.value !== undefined;
  if (defersToDefault) return { ...held, value: protectedValue };
  if (!stale || input.disableAutomaticWrites) return held;
  try {
    const proposal: unknown = rule.expression.evaluate(
      rule.arguments.map(read),
    );
    const value =
      protectedValue === undefined && isModelValue(proposal)
        ? load && proposal !== undefined
          ? fillProtectedValue(
              load,
              field.source.path,
              proposal,
              field.template,
            )
          : proposal
        : undefined;
    return value !== undefined
      ? { key, value, isFormula: true, evaluation: {} }
      : { ...held, evaluation: {} };
  } catch (cause) {
    return {
      ...held,
      evaluation: {
        error: new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          'Derived expression failed',
          {
            cause,
            path: field.pointer,
            schemaPath: key.declaration,
          },
        ),
      },
    };
  }
};
