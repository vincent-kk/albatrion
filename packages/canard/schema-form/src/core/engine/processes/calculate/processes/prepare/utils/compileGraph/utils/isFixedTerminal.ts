import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { isFixedConjunction } from './compileSelectionField/isFixedConjunction';
import { isEditedWhole } from './isEditedWhole';
import { asksForOneInput } from './isFixedTerminal/asksForOneInput';
import { takesContainer } from './isFixedTerminal/takesContainer';

/**
 * Tell whether one input edits the whole value of an address, whatever applies there: a declaration asks for it
 * (`options.terminal`), and none that can apply asks for the parts.
 * @param candidates - The edges of the address.
 * @returns False where no declaration asks for it, also if nothing divides the value.
 */
export function isFixedTerminal(candidates: readonly EdgeInput[]): boolean {
  return (
    candidates.some(asksForOneInput) &&
    candidates.every(
      (edge) =>
        isNeverDivided(edge) ||
        (edge.shape.strategy.kind === NODE_STRATEGY_TERMINAL &&
          // The vote of an alternative counts only while no other one applies with it.
          (!edge.shape.strategy.requiresSoleLayout ||
            isFixedConjunction(candidates))),
    )
  );
}

/** Tell whether nothing could divide a value of an edge, with or without a declaration that asks for one input. */
export const isNeverDivided = (edge: EdgeInput): boolean =>
  !takesContainer(edge) || isEditedWhole(edge.shape.kinds, edge.contributions);
