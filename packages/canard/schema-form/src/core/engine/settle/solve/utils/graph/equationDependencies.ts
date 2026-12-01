import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { Equation } from '../../types/equation';
import type { ProjectedField } from '../../types/projectedField';
import { isAtOrBelow } from '../selection/isAtOrBelow';
import { collectReplacementPointers } from './collectReplacementPointers';
import { collectTrimmedArrays } from './collectTrimmedArrays';
import { hasTrailingReadInfluence } from './hasTrailingReadInfluence';

/**
 * Find each predecessor that could change a read, declaration or inherited base.
 * @param equations - Bound writers and readers in declaration order
 * @param root - Current layout, including arrays that may trim their suffix
 * @returns Reader-to-writer relation indexed by the same equation ordinals
 */
export const equationDependencies = (
  equations: readonly Equation[],
  root: ProjectedField,
): number[][] => {
  const trimmed = collectTrimmedArrays(root);
  const rawReads = new Set(
    equations.flatMap((equation) =>
      equation.kind === 'gate' && equation.rule.rawTarget !== undefined
        ? [equation.rule.rawTarget]
        : [],
    ),
  );
  const replacements = collectReplacementPointers(root, rawReads);
  return equations.map((reader) =>
    equations.flatMap((writer, index) => {
      for (const target of writer.targets) {
        if (
          reader.kind === 'derived' &&
          isAtOrBelow(target, reader.rule.pointer) &&
          (writer.kind === 'gate' || target !== reader.rule.pointer)
        )
          return [index];
        if (
          reader.rule.reads.some(
            (path) =>
              readPointerSegment(path, 0) !== PointerOperator.Context &&
              (reader.kind === 'gate' && reader.rule.rawTarget === path
                ? (isAtOrBelow(target, path) &&
                    (target !== path ||
                      writer.kind === 'derived' ||
                      writer.rawTargets.has(path) ||
                      replacements.has(path))) ||
                  (target !== path &&
                    hasTrailingReadInfluence(path, target, trimmed))
                : isAtOrBelow(target, path) ||
                  isAtOrBelow(path, target) ||
                  hasTrailingReadInfluence(path, target, trimmed)),
          )
        )
          return [index];
      }
      return reader.kind === 'gate' &&
        (reader.rule.admission?.dependencyKeys.has(writer.rule.key) ??
          reader.rule.prerequisites.some(({ key }) => key === writer.rule.key))
        ? [index]
        : [];
    }),
  );
};
