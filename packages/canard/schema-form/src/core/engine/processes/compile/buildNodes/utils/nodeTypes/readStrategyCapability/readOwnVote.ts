import { NODE_STRATEGY_TERMINAL } from '@/schema-form/constants/fieldNodeStrategies';

import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { allowsTogether } from '../../../../../../foundations/utils/conditions/allowsTogether';
import type { StrategyGates } from './readStrategyGates';

/** A declaration with what it needs to apply. */
export interface StrategyEvidence {
  /** The declaration that votes. */
  readonly declaration: PropertyDeclaration;
  /** What has to hold for its vote to count. */
  readonly gates: StrategyGates;
}

/**
 * Prove without its ways that a field is always one input: each of its shapes says so itself, which comes by every way that
 * brings the shape, and nothing says otherwise.
 * @param shapes - The shapes of the field.
 * @param voters - All declarations that say which strategy they want, the shapes among them.
 * @returns `always`, or `alone` where that holds because the shape is the only one, or undefined when it takes the ways to tell.
 */
export function readOwnVote(
  shapes: readonly StrategyEvidence[],
  voters: readonly StrategyEvidence[],
): 'always' | 'alone' | undefined {
  const isUnanimous =
    shapes.length > 0 &&
    shapes.every((shape) => voters.includes(shape)) &&
    voters.every(
      ({ declaration }) => declaration.strategyVote === NODE_STRATEGY_TERMINAL,
    );
  if (!isUnanimous) return undefined;
  if (
    shapes.every(
      ({ declaration }) => declaration.context === DECLARATION_CONTEXT_CONJUNCTION,
    )
  )
    return 'always';
  return voters.length === 1 && hasOneWayAtOnce(shapes[0].gates)
    ? 'alone'
    : undefined;
}

/**
 * Tell whether two ways to a declaration are never open together. Two that differ take other ways of one joined condition, and two
 * at a time are enough: three open ways hold two.
 */
const hasOneWayAtOnce = ({ joinedNeeds }: StrategyGates): boolean =>
  joinedNeeds.every(({ ways }) =>
    ways.every(
      (way, at) =>
        !ways.slice(at + 1).some((other) => allowsTogether(way, other)),
    ),
  );
