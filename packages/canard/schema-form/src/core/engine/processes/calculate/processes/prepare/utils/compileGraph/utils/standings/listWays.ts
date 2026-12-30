import type {
  ContributionInput,
  EdgeInput,
  GateInput,
} from '../../../../../../structures/contract/types/graphInput';
import type {
  GateCoordinate,
  SelectionContribution,
  SlotWalk,
  WalkWay,
} from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { readStanding } from '../../../../../../structures/contract/utils/declarations/readStanding';
import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import { findStanding } from '../findStanding';

/** The ways to the declarations of an address, with what each declaration says about them. */
interface ListedWays extends Pick<SlotWalk, 'ways' | 'copies' | 'holders' | 'opens' | 'bare'> {
  /** What reads what each asks before it lets anything in it give children; absent where none asks. */
  readonly readers?: readonly ContributionInput['readGiving'][];
}

/**
 * List the ways to the contributions of an address, and behind them the ways to what leads from one to another
 * (`EdgeInput.leads`).
 * @param unit - The unit of the address.
 * @param parent - The field that holds the address; -1 for the root.
 * @param contributions - The contributions.
 * @param bind - Binds the conditions of a way. Those of a declaration with one way are asked with the declaration itself.
 * @returns The ways of each one, where a way refers to another one by its position, what each one says about types as an open
 *   alternative, which say nothing but `$ref`, and what reads the conditions under which they give children.
 */
export function listWays(
  unit: CompileUnit,
  parent: number,
  contributions: readonly Pick<SelectionContribution, 'edge' | 'input'>[],
  bind: (gates: readonly GateInput[]) => readonly GateCoordinate[],
): ListedWays {
  const nodes = [
    ...contributions,
    ...[...new Set(contributions.map(({ edge }) => edge))].flatMap(listLeads),
  ];
  const copies = new Map<number, number[]>();
  const firstOf = new Map<number, number>();
  let hasReader = false;
  for (const [node, { input }] of nodes.entries()) {
    if (input.readGiving) hasReader = true;
    // What a parent addresses to the field holds nothing there.
    if (input.host.climbSteps !== 0) continue;
    const first = firstOf.get(input.id) ?? node;
    firstOf.set(input.id, first);
    copies.set(first, [...(copies.get(first) ?? []), node]);
  }
  const ways: (readonly WalkWay[])[] = [];
  for (const [node, { edge, input }] of nodes.entries()) {
    const first = firstOf.get(input.id);
    if (input.host.climbSteps === 0 && first !== node) {
      ways.push(ways[first!]);
      continue;
    }
    const isLead = node >= contributions.length;
    const external = (standing?: Standing): WalkWay => ({
      standing: {
        ...findStanding(
          unit,
          { parent, edge },
          input,
          standing ?? readStanding(unit.compilation, input),
        ),
        position: node,
      },
      guards: [],
    });
    ways.push(
      input.ways.length === 0
        ? [external()]
        : input.ways.map((way) => {
            const guards =
              isLead || input.ways.length > 1 ? bind(way.gates) : [];
            const from = way.standing ? undefined : firstOf.get(way.parentId);
            return from === undefined
              ? { ...external(way.standing), guards }
              : { from, ...(way.place && { place: way.place }), guards };
          }),
    );
  }
  const several = [...copies].filter(([, all]) => all.length > 1);
  const holders = several.flatMap(([, all]) =>
    all.map((node) => {
      const { edge, input } = nodes[node];
      const held = input.ways.map(({ parentId }) =>
        copies.get(firstOf.get(parentId) ?? -1)?.find((at) => nodes[at].edge === edge),
      );
      return [node, held] as const;
    }),
  );
  return {
    ways,
    ...(several.length > 0 && {
      copies: new Map(several),
      holders: new Map(holders),
    }),
    opens: nodes.map(({ input }) => input.opens),
    ...(hasReader && { readers: nodes.map(({ input }) => input.readGiving) }),
    bare: new Set(
      nodes.flatMap(({ input }, node) => (input.isBareReference ? [node] : [])),
    ),
  };
}

/** List what stands between the contributions of an edge. */
const listLeads = (edge: EdgeInput) =>
  (edge.leads ?? []).map((lead) => ({
    edge,
    input: {
      ...edge.contributions[0],
      referencePriority: undefined,
      isBareReference: undefined,
      readGiving: undefined,
      ...lead,
    },
  }));
