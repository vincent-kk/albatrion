import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import { isFixedConjunction } from './compileSelectionField/isFixedConjunction';
import { takesContainer } from './isFixedTerminal/takesContainer';

/**
 * Tell whether one input edits the whole value of an address, whatever applies there: a declaration asks for it
 * (`options.terminal`), and none that can apply asks for the parts.
 * @param candidates - The edges of the address.
 * @returns False where no declaration asks for it, also if nothing divides the value.
 */
export function isFixedTerminal(candidates: readonly EdgeInput[]): boolean {
  return (
    candidates.some(({ contributions }) =>
      contributions.some(({ strategy }) => strategy === NODE_STRATEGY_TERMINAL),
    ) &&
    candidates.every(
      (edge) =>
        !takesContainer(edge) ||
        (edge.shape.strategy.kind === NODE_STRATEGY_TERMINAL &&
          // The vote of an alternative counts only while no other one applies with it.
          (!edge.shape.strategy.requiresSoleLayout ||
            isFixedConjunction(candidates))),
    )
  );
}
