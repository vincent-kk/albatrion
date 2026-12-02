import { isTypelessDeclaration } from '../../../../utils/nodeIdentity/isTypelessDeclaration';
import type { BlueprintNode, StrategyCapability } from '../../../types/node';
import { readStrategyGates } from './readStrategyCapability/readStrategyGates';

/** A template can offer more than one behavior when a different type row is selected. */
const SWITCHABLE = Object.freeze({
  kind: 'switchable',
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
  const hasConjunctionShape = declarations.some(
    ({ role, scope, context }) =>
      role === 'declaration' && scope === 'node' && context === 'conjunction',
  );
  const prior: ReadonlyMap<string, boolean>[] = [];
  let range: StrategyCapability | undefined;
  for (const declaration of declarations) {
    if (
      declaration.isValidationOnly ||
      declaration.ownTypes === undefined ||
      isTypelessDeclaration(declaration, hasConjunctionShape) ||
      (declaration.context === 'declaration' && declaration.role === 'overlay')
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
    if (range.kind === 'switchable') return range;
    if (declaration.context === 'conjunction') {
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
  return left.kind === 'terminal' && left.requiresSoleLayout ? left : right;
}
