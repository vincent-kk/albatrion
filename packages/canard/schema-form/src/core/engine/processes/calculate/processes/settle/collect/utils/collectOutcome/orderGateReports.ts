import { OPERATION_REPORT_TYPE_CONFLICT } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { compareNumberLists } from '../../../../../../../foundations/utils/compute/compareNumberLists';
import { selectSuppliers } from '../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import { listGates } from '../../../../../structures/contract/utils/declarations/listGates';
import { readSupplierFacts } from '../../../../../structures/contract/utils/declarations/readSupplierFacts';
import { readCandidates } from '../../../../../structures/graph/utils/ranks/readCandidates';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type {
  DeclarationReport,
  OperationReports,
  PlacedReport,
} from '../../../../../structures/state/types/operationReports';
import type { ReactionPath } from '../../../../../structures/state/types/reactionPath';
import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { readSegments } from '../../../utils/lifetimes/readSegments';
import { createRankReader } from '../../../utils/ranks/createRankReader';
import { compareReactionPaths } from '../compareReactionPaths';

/** A report with what decides its turn. */
interface RankedReport {
  readonly report: DeclarationReport;
  /** The rank of the declaration that is wrong, from the root of the form. */
  readonly rank: readonly number[];
  readonly path: ReactionPath;
}

/**
 * Put what the rules did wrong in the order the declarations are written, behind the warnings about the input. Each use of
 * a shared definition has its own place in that order, as if it were written out there; the rows of a list share the one of
 * their declaration and follow by position.
 * @param engineState - The compiled ranks and the committed readings, which name the declaration of a conflict.
 * @param state - The state whose occurrences the reports name.
 * @param reports - What the operation had to say.
 * @param conflicts - The declaration conflicts found at the published readings.
 * @returns Reports in delivery order.
 */
export function orderGateReports(
  engineState: EngineState,
  state: State,
  reports?: OperationReports,
  conflicts?: readonly PlacedReport[],
): readonly Report[] {
  const placed = [...(reports?.failures ?? []), ...(conflicts ?? [])];
  const warnings = reports?.warnings ?? EMPTY_LIST;
  if (placed.length < 2)
    return [...warnings, ...placed.map(({ report }) => report)];
  const { readRank } = createRankReader(state);
  const ranked = placed.map(({ id, report }): RankedReport => {
    const declaration = findDeclaration(engineState, state, id, report);
    const edges = readCandidates(engineState.compiled.facts, {
      graph: state.template[id],
      local: state.local[id],
    });
    const edge = edges.find(({ contributions }) =>
      contributions.includes(declaration),
    );
    return {
      report,
      rank: readRank(
        id,
        edge ?? edges[0],
        declaration,
        report.kind === OPERATION_REPORT_TYPE_CONFLICT ? 'first' : 'last',
      ),
      path: readSegments(engineState, state, id),
    };
  });
  ranked.sort(compareReports);
  return [...warnings, ...ranked.map(({ report }) => report)];
}

/**
 * Find the declaration that holds the clause a report is about, or the first one of the field. A definition can have several
 * declarations there, which stand in different ways. For a condition the last one that applies counts, for a setting the last one
 * that gives settings: a branch that nothing chooses gives none beside another shape.
 */
function findDeclaration(
  engineState: EngineState,
  state: State,
  id: number,
  report: DeclarationReport,
): ContributionInput {
  if (report.kind === OPERATION_REPORT_TYPE_CONFLICT)
    return engineState.readings.get(report.ref)!.conflict!;
  const { contributions } = report.host.edge;
  const { schemaPath } = report;
  const holdsCondition = ({ gates }: ContributionInput): boolean =>
    listGates(gates).some((gate) => gate.schemaPath === schemaPath);
  const declaration =
    contributions.find(
      (item) => holdsCondition(item) || holdsSetting(item, schemaPath),
    ) ?? contributions[0];
  const facts = readSelection(state, id);
  if (!facts) return declaration;
  const { selections, hasSeveralShapes } = facts;
  const last = (list: readonly ContributionInput[]) =>
    list.filter((item) => item.schemaPath === declaration.schemaPath).at(-1);
  const supplier = holdsCondition(declaration)
    ? undefined
    : last(selectSuppliers(selections, readSupplierFacts, hasSeveralShapes));
  return supplier ?? last(selections) ?? declaration;
}

/** Tell whether a declaration writes a formula, a handler or a flag at an address. */
const holdsSetting = (
  { derived, inject, flags }: ContributionInput,
  schemaPath: string | undefined,
): boolean =>
  derived?.expression.schemaPath === schemaPath ||
  inject?.schemaPath === schemaPath ||
  Object.values(flags ?? {}).some(
    (flag) => typeof flag === 'object' && flag.schemaPath === schemaPath,
  );

/** Compare by declaration, then by address, then by clause. */
function compareReports(left: RankedReport, right: RankedReport): number {
  const order =
    compareNumberLists(left.rank, right.rank) ||
    compareReactionPaths(left.path, right.path);
  const clause = left.report.schemaPath ?? $.Root;
  const other = right.report.schemaPath ?? $.Root;
  if (order || clause === other) return order;
  return clause < other ? -1 : 1;
}
