// Frozen for judge W from src/core/engine/settle/solve/utils/view/collectDefaultDependencies.ts at 544b08ba1.
import { PointerOperator } from '../../../../../../helpers/jsonPointer/constants/PointerOperator';
import { appendSegment } from '../../../../../../helpers/jsonPointer/utils/appendSegment';
import { readPointerSegment } from '../../../../../../helpers/jsonPointer/utils/readPointerSegment';

import type {
  DefaultDependency,
  LatentDefaultPlace,
} from '@/schema-form/core/engine/settle/types/solvedState';
import type { EquationResult } from '@/schema-form/core/engine/settle/solve/__tests__/fixtures/frozenSolve/types/equationResult';
import { hasTrailingReadInfluence } from '../graph/hasTrailingReadInfluence';
import { isAtOrBelow } from '../selection/isAtOrBelow';

/**
 * Walk the Solve equations that supply candidacy and the permitted proposal.
 * @param solved - Complete graph of bound rules and read predecessors
 * @param latent - Places that may supply defaults, even while they are unselected
 * @param heldLoadFormulaSlots - Load slots whose default or protection holds the formula value
 * @returns Direct slot prerequisites; the reaction chooser follows pending-place closure
 */
export const collectDefaultDependencies = (
  solved: Pick<EquationResult, 'equations' | 'edges' | 'trimmed'>,
  latent: readonly LatentDefaultPlace[],
  heldLoadFormulaSlots: ReadonlySet<string>,
): DefaultDependency[] => {
  if (latent.length < 2) return [];
  const { equations, edges, trimmed } = solved;
  const addresses = latent.map((place) => ({
    place,
    pointer: place.path.reduce<string>(appendSegment, ''),
  }));
  const heldFormulas = equations.map(
    (equation) =>
      equation.kind === 'derived' &&
      heldLoadFormulaSlots.has(equation.rule.source.slot),
  );
  const supplies = equations.map((equation, index) => {
    if (equation.kind === 'gate') return [...equation.readingTargets];
    return heldFormulas[index] ? [] : [equation.rule.pointer];
  });
  const result: DefaultDependency[] = [];
  for (const waiting of addresses) {
    const upstream = new Set(
      equations.flatMap((equation, index) =>
        (equation.kind === 'gate' &&
          equation.defaultTargets.has(waiting.pointer)) ||
        supplies[index].some(
          (target) =>
            isAtOrBelow(target, waiting.pointer) ||
            isAtOrBelow(waiting.pointer, target) ||
            hasTrailingReadInfluence(waiting.pointer, target, trimmed),
        )
          ? [index]
          : [],
      ),
    );
    const reads = new Set<string>();
    for (const index of upstream) {
      const reader = equations[index];
      const heldFormula =
        reader.kind === 'derived' && heldFormulas[index]
          ? reader.rule
          : undefined;
      if (!heldFormula)
        for (const path of reader.rule.reads)
          if (readPointerSegment(path, 0) !== PointerOperator.Context)
            reads.add(path);
      for (const predecessor of edges[index]) {
        const supplier = equations[predecessor];
        if (
          !heldFormula ||
          (supplier.kind === 'gate' &&
            supplier.defaultTargets.has(heldFormula.pointer))
        )
          upstream.add(predecessor);
      }
    }
    for (const { place, pointer } of addresses) {
      if (place.slot === waiting.place.slot) continue;
      for (const path of reads) {
        if (!isAtOrBelow(path, pointer) && !isAtOrBelow(pointer, path))
          continue;
        result.push({
          waiting: waiting.place.path,
          waitingSlot: waiting.place.slot,
          prerequisite: place.path,
          prerequisiteSlot: place.slot,
        });
        break;
      }
    }
  }
  return result;
};
