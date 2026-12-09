import {
  PointerOperator,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type { LoadProtection } from '../../../../types/sourceState';
import { isLoadScope } from '../../../../utils/loadProtection/isLoadScope';
import { readInitialPortion } from '../../../../utils/loadProtection/readInitialPortion';
import type { Equation } from '../frozenSolve/types/equation';
import type { ProjectedField } from '../../../types/projectedField';
import { collectReplacementPointers } from '../frozenSolve/utils/graph/collectReplacementPointers';
import { hasTrailingReadInfluence } from '../../../utils/graph/hasTrailingReadInfluence';
import { isAtOrBelow } from '../../../utils/selection/isAtOrBelow';

/**
 * Find each predecessor that could change a read, declaration or inherited base.
 * @param equations - Bound writers and readers in declaration order
 * @param root - Current layout, including arrays that may trim their suffix
 * @param trimmed - Array outputs that can mask positions at this layout
 * @param load - Scope in which a default can defer a formula
 * @returns Reader-to-writer relation indexed by the same equation ordinals
 */
export const generalEquationDependencies = (
  equations: readonly Equation[],
  root: ProjectedField,
  trimmed: readonly string[],
  load: LoadProtection | undefined,
): number[][] => {
  const rawReads = new Set(
    equations.flatMap((equation) =>
      equation.kind === 'gate' && equation.rule.rawTarget !== undefined
        ? [equation.rule.rawTarget]
        : [],
    ),
  );
  const storedHosts = equations.flatMap((equation) =>
    equation.kind === 'gate' && equation.rule.readsStoredHost
      ? [equation.rule.host]
      : [],
  );
  const replacements = collectReplacementPointers(root, rawReads, storedHosts);
  return equations.map((reader) => {
    const path =
      reader.kind === 'derived' ? reader.rule.source.path : undefined;
    const isLoading = path !== undefined && isLoadScope(load, path);
    const hasInitial =
      load &&
      isLoading &&
      (readInitialPortion(load, path, () => undefined, 'input') !== undefined ||
        readInitialPortion(load, path, () => undefined, 'default') !==
          undefined);
    return equations.flatMap((writer, index) => {
      if (
        reader.kind === 'gate' &&
        writer.kind === 'gate' &&
        writer !== reader &&
        writer.strategyTargets &&
        [...writer.strategyTargets].some(
          (target) =>
            reader.targets.size > 0 &&
            [...reader.targets].every(
              (address) => address !== target && isAtOrBelow(target, address),
            ),
        )
      )
        return [index];
      if (
        reader.kind === 'derived' &&
        writer.kind === 'gate' &&
        isLoading &&
        (writer.defaultTargets.has(reader.rule.pointer) ||
          (hasInitial &&
            ([...writer.typeTargets].some((target) =>
              isAtOrBelow(target, reader.rule.pointer),
            ) ||
              (writer.strategyTargets &&
                [...writer.strategyTargets].some(
                  (target) =>
                    target !== reader.rule.pointer &&
                    isAtOrBelow(target, reader.rule.pointer),
                )))))
      )
        return [index];
      const outputTargets =
        writer.kind === 'gate' ? writer.readingTargets : writer.targets;
      for (const target of outputTargets) {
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
                ? reader.rule.readsStoredHost
                  ? writer.kind === 'gate' && (
                      (replacements.has(target) && isAtOrBelow(path, target)) ||
                      (target === path ? writer.rawTargets.has(target) :
                        isAtOrBelow(target, path) && (replacements.has(target) ||
                          writer.rawTargets.has(target) || writer.typeTargets.has(target) ||
                          writer.strategyTargets?.has(target)))
                    )
                  : isAtOrBelow(target, path) &&
                  (writer.kind === 'derived' ||
                    writer.rawTargets.has(target) ||
                    replacements.has(target) ||
                    (target !== path &&
                      (writer.typeTargets.has(target) ||
                        writer.strategyTargets?.has(target))))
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
    });
  });
};
