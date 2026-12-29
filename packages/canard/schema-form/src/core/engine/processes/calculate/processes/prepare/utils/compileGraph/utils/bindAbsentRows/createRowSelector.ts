import type {
  AbsentRows,
  SchemaSite,
} from '../../../../../../structures/contract/types/calculator';
import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { collectApplied } from '../../../../../../structures/state/utils/selections/collectApplied';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../types/templatePlace';
import { listOrderGates } from '../bindTemplateRoot/listOrderGates';
import { createRowReader } from './createRowReader';
import { createRowsSelector } from './createRowsSelector';
import type { RowReader } from './types/rowReader';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type SitesByRows = Map<AbsentRows, SchemaSite>;

/**
 * Create what tells the facts of a row that is not there: the plan of its template, with the conditions read at the list. A row
 * that is a list itself has rows that are not there either.
 * @param unit - The unit of the list.
 * @param place - Where the list uses the template.
 * @param reader - Reads for the rows of the list.
 * @param around - The templates of the rows around the list that are not there.
 * @returns A function from what the reader reads to the facts. Equal facts are one object.
 */
export function createRowSelector(
  unit: CompileUnit,
  place: TemplatePlace,
  reader: RowReader,
  around: readonly CompileUnit[],
): (facts: readonly unknown[]) => SchemaSite {
  const { template } = place;
  const { graph } = template;
  const row = createRowReader(unit, place, reader);
  const selectOwn = createOwnSelector(template, row);
  const list = [0, ...(graph.twinsAfter[0] ?? [])].find(
    (id) => graph.kind[id] === ARRAY,
  );
  if (list === undefined) return selectOwn;
  const inner = [...around, template];
  const selectRows = createRowsSelector(template, list, row, inner);
  const known = new Map<SchemaSite, SitesByRows>();
  return (facts) => {
    const own = selectOwn(facts);
    const absentRows = selectRows(facts);
    const sites: SitesByRows = known.get(own) ?? new Map();
    known.set(own, sites);
    const site = sites.get(absentRows) ?? Object.freeze({ ...own, absentRows });
    sites.set(absentRows, site);
    return site;
  };
}

/** Create what tells the declarations of the row itself. */
function createOwnSelector(
  { graph, drafts: [draft] }: CompileUnit,
  { decide, decideCondition }: ReturnType<typeof createRowReader>,
): (facts: readonly unknown[]) => SchemaSite {
  const plan = graph.selections?.get(0);
  if (plan) {
    // What a place consumes is known before the first selection.
    const listed = [
      ...plan.contributions.flatMap(({ guards }) => guards),
      ...listOrderGates(plan.placeOrder?.pairs ?? []),
    ];
    const decisions = new Map(
      listed.map((gate) => [gate, decide(gate.occurrence)]),
    );
    return (facts) => {
      const holds = (gate: GateCoordinate) =>
        decisions.get(gate)!(facts) === !gate.negated;
      return plan.resolve(collectApplied(plan, holds));
    };
  }
  const { edge, selections, kinds } = draft;
  const declared: SchemaSite = Object.freeze({
    edge,
    selections,
    kinds,
    hasTypeConflict: false,
  });
  const undeclared = Object.freeze({ ...declared, selections: [] });
  const gates = selections
    .flatMap((contribution) => contribution.gates)
    .filter(({ decidesField }) => !decidesField)
    .map((gate) => ({ gate, decision: decideCondition(gate.condition, 0) }));
  return (facts) =>
    gates.every(({ gate, decision }) => decision(facts) === !gate.negated)
      ? declared
      : undeclared;
}
