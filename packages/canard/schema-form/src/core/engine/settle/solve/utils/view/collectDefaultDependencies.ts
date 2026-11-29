import {
  PointerOperator,
  appendSegment,
  readPointerSegment,
} from '@/schema-form/helpers/jsonPointer';

import type {
  DefaultDependency,
  LatentDefaultPlace,
} from '../../../types/solvedState';
import type { EquationResult } from '../../types/equationResult';
import { isAtOrBelow } from '../selection/isAtOrBelow';

/**
 * Walk from default selectors through the Solve graph to the nearest latent places.
 * @param solved - Complete graph of bound rules and read predecessors
 * @param latent - Places that may supply defaults, even while they are unselected
 * @returns Direct slot prerequisites; the reaction chooser follows pending-place closure
 */
export const collectDefaultDependencies = (
  solved: EquationResult,
  latent: readonly LatentDefaultPlace[],
): DefaultDependency[] => {
  const addresses = latent.map((place) => ({
    place,
    pointer: place.path.reduce<string>(appendSegment, ''),
  }));
  const result: DefaultDependency[] = [];
  for (const waiting of addresses) {
    const upstream = new Set(
      solved.equations.flatMap((equation, index) =>
        equation.kind === 'gate' &&
        [...equation.targets].some((target) =>
          isAtOrBelow(target, waiting.pointer),
        )
          ? [index]
          : [],
      ),
    );
    const linked = new Set<string>();
    for (const index of upstream) {
      const equation = solved.equations[index];
      const direct = addresses.filter(({ pointer }) =>
        equation.rule.reads.some(
          (path) =>
            readPointerSegment(path, 0) !== PointerOperator.Context &&
            (isAtOrBelow(path, pointer) || isAtOrBelow(pointer, path)),
        ),
      );
      for (const { place } of direct) {
        if (linked.has(place.slot)) continue;
        linked.add(place.slot);
        result.push({
          waiting: waiting.place.path,
          waitingSlot: waiting.place.slot,
          prerequisite: place.path,
          prerequisiteSlot: place.slot,
        });
      }
      for (const predecessor of solved.edges[index]) {
        const introducesMore = [...solved.equations[predecessor].targets].some(
          (target) =>
            !direct.some(({ pointer }) => isAtOrBelow(pointer, target)),
        );
        if (introducesMore) upstream.add(predecessor);
      }
    }
  }
  return result;
};
