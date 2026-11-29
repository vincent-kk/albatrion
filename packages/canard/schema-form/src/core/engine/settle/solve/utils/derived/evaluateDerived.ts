import { equals } from '@winglet/common-utils/object';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { ModelData } from '../../../types/modelData';
import type { BoundDerived } from '../../types/boundDerived';
import type { DerivedResult } from '../../types/derivedResult';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { findProjectedField } from '../projection/findProjectedField';
import { readOutput } from '../projection/readOutput';
import { isAtOrBelow } from '../selection/isAtOrBelow';
import { readSelectedControl } from '../selection/readSelectedControl';
import { isModelValue } from '../source/isModelValue';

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
    path === '@' ? input.context : readOutput(root.output, path);
  const key = {
    declaration: rule.expression.schemaPath,
    inputs: rule.reads.map(read),
  };
  const instance = field.source.instance;
  const held = { key, value: field.source.value, isFormula: false };
  const stale =
    instance === undefined ||
    !input.previouslyLiveInstances.has(instance) ||
    !equals(input.memory.get(instance)?.derivedKey, key) ||
    input.invalidatedAncestors.some((path) => {
      const pointer = path.reduce<string>(appendSegment, '');
      return pointer !== field.pointer && isAtOrBelow(pointer, field.pointer);
    });
  if (!stale || input.disableAutomaticWrites) return held;
  try {
    const proposal: unknown = rule.expression.evaluate(
      rule.arguments.map(read),
    );
    return proposal !== undefined && isModelValue(proposal)
      ? { key, value: proposal, isFormula: true, evaluation: {} }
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
