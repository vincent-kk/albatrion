import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  STRATEGY_CAPABILITY_SWITCHABLE,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/strategyCapability';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import {
  type BlueprintNode,
  type StrategyCapability,
  belongsToShape,
} from '../../../../../structures/blueprint';
import { impliesOneOf } from '../../../../../foundations/utils/conditions/impliesOneOf';
import type { AnalysisContext } from '../../../types/analysis';
import {
  type StrategyGates,
  readStrategyGates,
} from './readStrategyCapability/readStrategyGates';
import { orderWays } from './readTemplateStrategyCapability/orderWays';

/** A template can offer more than one behavior when a different type row is selected. */
const SWITCHABLE = Object.freeze({
  kind: STRATEGY_CAPABILITY_SWITCHABLE,
} satisfies StrategyCapability);

/**
 * Combine the strategy capabilities of every row that can supply a template's kind. The first declaration that applies supplies it,
 * so one that never applies without another one before it supplies none. One that several ways bring stands at another place on each,
 * so the ways are asked one after the other (`orderWays`).
 * @param context - The fragments with their ways.
 * @param node - Canonical authored row, including its ordered contributions
 * @param rows - Specialized type rows indexed by their authored contribution
 * @returns The template's strategy range, including the canonical fallback when no type is forced
 */
export function readTemplateStrategyCapability(
  { fragments }: Pick<AnalysisContext, 'fragments'>,
  node: BlueprintNode,
  rows: ReadonlyMap<number, BlueprintNode>,
): StrategyCapability {
  const { declarations, strategyCapability } = node;
  // Rows that all publish the same need no proof of which of them can apply.
  if ([...rows.values()].every((row) => row.strategyCapability === strategyCapability))
    return strategyCapability;
  const prior: StrategyGates[] = [];
  let range: StrategyCapability | undefined;
  for (const { declaration, gates: needed, isPlaced } of orderWays(fragments, declarations)) {
    if (
      declaration.isValidationOnly ||
      declaration.ownTypes === undefined ||
      declaration.isAdmissionOnly ||
      (declaration.context === DECLARATION_CONTEXT_DECLARATION && !belongsToShape(declaration))
    )
      continue;
    const gates = readStrategyGates(needed);
    if (!gates || impliesOneOf(gates, prior)) continue;
    const capability =
      rows.get(declaration.id)?.strategyCapability ?? strategyCapability;
    range = combine(range, capability);
    if (range.kind === STRATEGY_CAPABILITY_SWITCHABLE) return range;
    if (declaration.context !== DECLARATION_CONTEXT_CONJUNCTION || !isPlaced) continue;
    if (gates.fixedAnswers.size === 0 && gates.joinedNeeds.length === 0) return range;
    prior.push(gates);
  }
  return combine(range, strategyCapability);
}

/** Union the admitted outcomes while respecting a terminal proof that needs the sole layout. */
function combine(
  left: StrategyCapability | undefined,
  right: StrategyCapability,
): StrategyCapability {
  if (!left) return right;
  if (left.kind !== right.kind) return SWITCHABLE;
  return left.kind === NODE_STRATEGY_TERMINAL && left.requiresSoleLayout ? left : right;
}
