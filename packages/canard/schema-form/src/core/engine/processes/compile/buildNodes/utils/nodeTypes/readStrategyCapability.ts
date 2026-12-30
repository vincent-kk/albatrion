import {
  NODE_STRATEGY_BRANCH,
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';

import {
  NODE_TYPE_UNION,
  NODE_TYPE_VIRTUAL,
} from '@/schema-form/constants/fieldNodeTypes';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { hasBranchLayout } from '../../../../../foundations/utils/nodeIdentity/hasBranchLayout';
import { allowsTogether } from '../../../../../foundations/utils/conditions/allowsTogether';
import { impliesOneOf } from '../../../../../foundations/utils/conditions/impliesOneOf';
import { joinNeeds } from '../../../../../foundations/utils/conditions/joinNeeds';
import {
  type BlueprintNode,
  type StrategyCapability,
  belongsToShape,
} from '../../../../../structures/blueprint';
import { isPartOf } from './readStrategyCapability/isPartOf';
import { listStrategyWays } from './readStrategyCapability/listStrategyWays';
import {
  type StrategyEvidence,
  readOwnVote,
} from './readStrategyCapability/readOwnVote';
import { readStrategyGates } from './readStrategyCapability/readStrategyGates';
import type { AnalysisContext } from '../../../types/analysis';

/** Shared results keep an authored capability from allocating per template. */
const BRANCH = Object.freeze({ kind: 'branch' } satisfies StrategyCapability);
const TERMINAL = Object.freeze({
  kind: 'terminal',
} satisfies StrategyCapability);
const SOLE_TERMINAL = Object.freeze({
  kind: 'terminal',
  requiresSoleLayout: true,
} satisfies StrategyCapability);
const SWITCHABLE = Object.freeze({
  kind: 'switchable',
} satisfies StrategyCapability);

/**
 * Prove what the deciding row can publish without reading runtime data.
 * @param row - The row's container routes, authored admissions and recorded statements
 * @param owners - The declarations of the field that lead to each one
 * @returns The strategy range, keeping unresolved gate correlations switchable
 */
export function readStrategyCapability(
  row: Pick<BlueprintNode, 'kind' | 'hasUnionLayoutChildren' | 'declarations'>,
  owners: AnalysisContext['declarationOwners'],
): StrategyCapability {
  if (row.kind === NODE_TYPE_VIRTUAL) return BRANCH;
  if (!hasBranchLayout(row.kind, row.hasUnionLayoutChildren))
    return row.kind === NODE_TYPE_UNION ? SOLE_TERMINAL : TERMINAL;
  const eligible = row.declarations.filter(
    ({ isValidationOnly }) => !isValidationOnly,
  );
  if (!eligible.some(({ strategyVote }) => strategyVote === NODE_STRATEGY_TERMINAL))
    return BRANCH;

  const evidence = eligible.flatMap((declaration) => {
    const gates = readStrategyGates(declaration.gates);
    return gates ? [{ declaration, gates }] : [];
  });
  const voters = evidence.filter(
    ({ declaration }) =>
      declaration.strategyVote !== undefined &&
      (declaration.context === DECLARATION_CONTEXT_CONJUNCTION ||
        belongsToShape(declaration)),
  );
  const stated = evidence.filter(
    ({ declaration }) => declaration.role === DECLARATION_ROLE_DECLARATION,
  );
  const own = readOwnVote(stated, voters);
  if (own) return own === 'alone' ? SOLE_TERMINAL : TERMINAL;
  // A shape that several ways bring is one for each of them, because one can be open without the others.
  const shapes: StrategyEvidence[] = [];
  for (const { declaration, gates } of stated) {
    const ways = listStrategyWays(gates);
    if (!ways) return SWITCHABLE;
    shapes.push(...ways.map((way) => ({ declaration, gates: way })));
  }

  let canBeTerminal = false;
  let canBeBranch = false;
  let requiresSoleLayout = false;
  for (const shape of shapes) {
    const isAccompanied = impliesOneOf(
      shape.gates,
      shapes.filter((other) => other !== shape).map(({ gates }) => gates),
    );
    const applicable = voters.filter(
      (vote) =>
        allowsTogether(shape.gates, vote.gates) &&
        (vote.declaration.context === DECLARATION_CONTEXT_CONJUNCTION ||
          (isPartOf(vote.declaration, shape.declaration, owners) &&
            !isAccompanied)),
    );
    const vetoes = applicable.filter(
      ({ declaration }) => declaration.strategyVote === NODE_STRATEGY_BRANCH,
    );
    const terminals = applicable.filter(
      ({ declaration }) => declaration.strategyVote === NODE_STRATEGY_TERMINAL,
    );
    // One vote for a branch outweighs every other one, so the field is one input where on some way none applies.
    canBeTerminal ||= terminals.some(
      ({ gates }) =>
        !impliesOneOf(
          joinNeeds(shape.gates, gates),
          vetoes.map((veto) => veto.gates),
        ),
    );
    const isGuaranteedByAll = impliesOneOf(
      shape.gates,
      terminals
        .filter(({ declaration }) => declaration.context === DECLARATION_CONTEXT_CONJUNCTION)
        .map(({ gates }) => gates),
    );
    const isGuaranteed =
      isGuaranteedByAll ||
      (impliesOneOf(shape.gates, terminals.map(({ gates }) => gates)) &&
        // Two shapes at a time are enough: any one beside the shape takes the vote from it.
        !shapes.some(
          (other) =>
            other !== shape && allowsTogether(shape.gates, other.gates),
        ));
    requiresSoleLayout ||= isGuaranteed && !isGuaranteedByAll;
    canBeBranch ||= !isGuaranteed || vetoes.length > 0;
    if (canBeTerminal && canBeBranch) return SWITCHABLE;
  }
  return !canBeTerminal
    ? BRANCH
    : requiresSoleLayout
      ? SOLE_TERMINAL
      : TERMINAL;
}
