import { resolvePointer } from '@/schema-form/helpers/jsonPointer';

import type { BoundDerived } from '../../types/boundDerived';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readAuthoredWatches } from './readAuthoredWatches';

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
  for (const { children, declarations, pointer, source, template } of pending) {
    pending.push(...children);
    if (template.kind === 'virtual') continue;
    const watches = readAuthoredWatches(declarations, pointer);
    for (const declaration of declarations) {
      const setting = readSelectedControl([declaration], 'derived');
      if (typeof setting?.value !== 'string') continue;
      const expression = state.expressions.get(setting.schemaPath);
      if (!expression) continue;
      const key = JSON.stringify([source.slot, setting.schemaPath]);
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
        reportPointer: declaration.tupleElement
          ? (declaration.controlHost ?? pointer)
          : pointer,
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
