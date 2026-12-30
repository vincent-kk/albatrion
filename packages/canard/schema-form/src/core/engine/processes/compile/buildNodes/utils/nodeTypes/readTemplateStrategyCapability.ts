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
import type { AnalysisContext } from '../../types/analysis';
import {
  type StrategyGates,
  readStrategyGates,
} from './readStrategyCapability/readStrategyGates';
import { readFirstWay } from './readTemplateStrategyCapability/readFirstWay';

/** A template can offer more than one behavior when a different type row is selected. */
const SWITCHABLE = Object.freeze({
  kind: STRATEGY_CAPABILITY_SWITCHABLE,
} satisfies StrategyCapability);

/**
 * Combine the strategy capabilities of every row that can supply a template's kind. The first declaration that applies supplies it,
 * so one that never applies without another one before it supplies none. The declarations are listed by their first way, so of one
 * that several ways bring only this way stands before the others for certain (`readFirstWay`).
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
  for (const declaration of declarations) {
    if (
      declaration.isValidationOnly ||
      declaration.ownTypes === undefined ||
      declaration.isAdmissionOnly ||
      (declaration.context === DECLARATION_CONTEXT_DECLARATION && !belongsToShape(declaration))
    )
      continue;
    const gates = readStrategyGates(declaration.gates);
    if (!gates || impliesOneOf(gates, prior)) continue;
    const capability =
      rows.get(declaration.id)?.strategyCapability ?? strategyCapability;
    range = combine(range, capability);
    if (range.kind === STRATEGY_CAPABILITY_SWITCHABLE) return range;
    if (declaration.context !== DECLARATION_CONTEXT_CONJUNCTION) continue;
    const first = readFirstWay(fragments, declaration.fragmentId);
    const before = first && readStrategyGates(first);
    if (!before) continue;
    if (before.fixed.size === 0 && before.joined.length === 0) return range;
    prior.push(before);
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
