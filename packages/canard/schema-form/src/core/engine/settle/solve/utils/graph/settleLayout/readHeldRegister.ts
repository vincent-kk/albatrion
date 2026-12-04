import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import { readOutput } from '../../../../utils/readings/readOutput';
import { sameModelValue } from '../../../../utils/readings/sameModelValue';
import type { DerivedResult } from '../../../types/derivedResult';
import type { Equation } from '../../../types/equation';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';

/**
 * Recover a scalar register when the incoming comparison key still holds.
 * @param state - Outside-load Solve that has no effective enclosing invalidation
 * @param equation - A predecessorless component's only occurrence
 * @param root - Current predecessor output with already completed registers
 * @param positions - Named root children indexed in the canonical layout's order
 * @returns The register of a nonstale formula, or absence when evaluation is required
 */
export function readHeldRegister(
  state: ProjectionState,
  equation: Equation,
  root: ProjectedField,
  positions: ReadonlyMap<string, number>,
): DerivedResult | undefined {
  if (equation.kind !== 'derived') return undefined;
  const { rule } = equation;
  const position = positions.get(rule.source.slot);
  const field = position === undefined ? undefined : root.children[position];
  if (
    !field?.isLive ||
    field.strategy !== 'terminal' ||
    field.source.slot !== rule.source.slot ||
    field.derivedChoice?.schemaPath !== rule.expression.schemaPath ||
    field.openingLoad ||
    field.terminalSource ||
    field.transition ||
    field.source.storage === 'split' ||
    (field.held !== null &&
      (typeof field.held === 'object' || typeof field.held === 'function'))
  )
    return undefined;
  const { input } = state;
  const instance = field.source.instance;
  if (instance === undefined || !input.previouslyLiveInstances.has(instance))
    return undefined;
  const key = {
    declaration: rule.expression.schemaPath,
    inputs: rule.reads.map((path) =>
      readPointerSegment(path, 0) === PointerOperator.Context
        ? input.context
        : readOutput(root.output, path),
    ),
  };
  if (
    key.inputs.some(
      (value) => value !== null && (typeof value === 'object' || typeof value === 'function'),
    )
  )
    return undefined;
  if (sameModelValue(input.memory.get(instance)?.derivedKey, key))
    return { key, value: field.held, strategy: field.strategy, isFormula: false };
  return undefined;
}
