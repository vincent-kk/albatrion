import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  STRATEGY_CAPABILITY_SWITCHABLE,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/strategyCapability';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_OVERLAY,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { isTypelessDeclaration } from '../../../../../foundations/utils/nodeIdentity/isTypelessDeclaration';
import type {
  BlueprintNode,
  StrategyCapability,
} from '../../../../../structures/blueprint';
import { readStrategyGates } from './readStrategyCapability/readStrategyGates';

/** A template can offer more than one behavior when a different type row is selected. */
const SWITCHABLE = Object.freeze({
  kind: STRATEGY_CAPABILITY_SWITCHABLE,
} satisfies StrategyCapability);

/**
 * Combine the strategy capabilities of every row that can supply a template's kind.
 * @param node - Canonical authored row, including its ordered contributions
 * @param rows - Specialized type rows indexed by their authored contribution
 * @returns The template's strategy range, including the canonical fallback when no type is forced
 */
export function readTemplateStrategyCapability(
  node: BlueprintNode,
  rows: ReadonlyMap<number, BlueprintNode>,
): StrategyCapability {
  const { declarations, strategyCapability } = node;
  // Rows that all publish the same need no proof of which of them can apply.
  if ([...rows.values()].every((row) => row.strategyCapability === strategyCapability))
    return strategyCapability;
  const prior: ReadonlyMap<string, boolean>[] = [];
  let range: StrategyCapability | undefined;
  for (const declaration of declarations) {
    if (
      declaration.isValidationOnly ||
      declaration.ownTypes === undefined ||
      isTypelessDeclaration(declaration) ||
      (declaration.context === DECLARATION_CONTEXT_DECLARATION && declaration.role === DECLARATION_ROLE_OVERLAY)
    )
      continue;
    const gates = readStrategyGates(declaration.gates);
    if (
      !gates ||
      prior.some((required) =>
        [...required].every(([key, polarity]) => gates.get(key) === polarity),
      )
    )
      continue;
    const capability =
      rows.get(declaration.id)?.strategyCapability ?? strategyCapability;
    range = combine(range, capability);
    if (range.kind === STRATEGY_CAPABILITY_SWITCHABLE) return range;
    if (declaration.context === DECLARATION_CONTEXT_CONJUNCTION) {
      if (gates.size === 0) return range;
      prior.push(gates);
    }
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
