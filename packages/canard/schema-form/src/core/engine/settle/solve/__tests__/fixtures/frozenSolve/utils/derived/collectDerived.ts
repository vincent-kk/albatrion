// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isPlainObject } from '@winglet/common-utils/filter';

import {
  appendSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../../../../blueprint/index';
import type { BoundDerived } from '../../../../../types/boundDerived';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { readAuthoredWatches } from './readAuthoredWatches';

/**
 * Locate the formula a field declaration authors, whether or not selection later lets it decide.
 * @param declaration - One bound declaration of the field; a fragment's own scope declares no formula of its own
 * @returns The `controls/derived` schema path when the declaration authors an expression string
 */
const readAuthoredFormula = ({
  schema,
  scope,
  schemaPath,
}: PropertyDeclaration): string | undefined =>
  scope === 'node' &&
  typeof schema === 'object' &&
  isPlainObject(schema.controls) &&
  typeof schema.controls.derived === 'string'
    ? appendSegment(appendSegment(schemaPath, 'controls'), 'derived')
    : undefined;

/**
 * Bind possible formulas to the current layout before selection is decided.
 * @param state - Compiled expression index
 * @param root - Provisional tree including inactive sources
 * @returns Unique authored formula occurrences and their bound dependencies
 */
export const collectDerived = (
  state: ProjectionState,
  root: ProjectedField,
): BoundDerived[] => {
  const rules = new Map<string, BoundDerived>();
  const pending = [root];
  for (const {
    children,
    equationChildren,
    declarations,
    pointer,
    source,
    template,
  } of pending) {
    pending.push(...(equationChildren ?? children));
    if (template.kind === 'virtual') continue;
    const watches = readAuthoredWatches(declarations, pointer);
    for (const declaration of declarations) {
      const schemaPath = readAuthoredFormula(declaration);
      if (schemaPath === undefined) continue;
      const expression = state.expressions.get(schemaPath);
      if (!expression) continue;
      const key = JSON.stringify([source.slot, schemaPath]);
      if (rules.has(key)) continue;
      const args = expression.dependencies.map((read) =>
        resolvePointer(declaration.controlHost ?? pointer, read),
      );
      const reads = new Map(
        expression.dependencies.map((read, index) => [read, args[index]]),
      );
      for (const [text, path] of watches)
        if (!reads.has(text)) reads.set(text, path);
      rules.set(key, {
        key,
        source,
        pointer,
        reportPointer: declaration.tupleElement?.groupPointer ?? pointer,
        declaration,
        expression,
        element: declaration.tupleElement,
        arguments: args,
        reads: [...reads.values()],
      });
    }
  }
  return [...rules.values()];
};
