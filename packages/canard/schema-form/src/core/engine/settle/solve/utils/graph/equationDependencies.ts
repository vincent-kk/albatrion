import type { Equation } from '../../types/equation';
import { isAtOrBelow } from '../selection/isAtOrBelow';

/**
 * Find each predecessor that could change a read, declaration or inherited base.
 * @param equations - Bound writers and readers in declaration order
 * @returns Reader-to-writer relation indexed by the same equation ordinals
 */
export const equationDependencies = (
  equations: readonly Equation[],
): number[][] =>
  equations.map((reader) =>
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
              path !== '@' &&
              (reader.kind === 'gate' && reader.rule.rawTarget === path
                ? isAtOrBelow(target, path) &&
                  (target !== path || writer.kind === 'derived')
                : isAtOrBelow(target, path) || isAtOrBelow(path, target)),
          )
        )
          return [index];
      }
      return reader.kind === 'gate' &&
        reader.rule.prerequisites.some(({ key }) => key === writer.rule.key)
        ? [index]
        : [];
    }),
  );
