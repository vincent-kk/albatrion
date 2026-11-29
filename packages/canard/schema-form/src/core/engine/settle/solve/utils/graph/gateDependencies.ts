import { isAtOrBelow } from '../selection/isAtOrBelow';
import type { GateTargets } from './collectGates';

/**
 * Find all condition writers that can affect a reader's decision.
 * @param gates - Concrete condition invocations and the targets they can change
 * @returns Reader-to-writer graph in declaration order
 */
export const gateDependencies = (gates: readonly GateTargets[]): number[][] =>
  gates.map(({ occurrence: reader }) =>
    gates.flatMap(({ occurrence: writer, targets }, index) =>
      reader.prerequisites.some(({ key }) => key === writer.key) ||
      reader.reads.some(
        (path) =>
          path !== '@' &&
          [...targets].some((target) =>
            reader.rawTarget === path
              ? target !== path && isAtOrBelow(target, path)
              : isAtOrBelow(target, path) || isAtOrBelow(path, target),
          ),
      )
        ? [index]
        : [],
    ),
  );
