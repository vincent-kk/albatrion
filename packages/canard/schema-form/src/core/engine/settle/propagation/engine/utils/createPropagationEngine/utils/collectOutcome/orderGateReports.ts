import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { Report } from '../../../../../../types/engineContract/operationOutcome';
import { EMPTY_LIST } from '../../../../../constants/empty';
import type { EngineState } from '../../../../../types/engineState';
import { compareReactionPaths } from '../../../../../utils/budget/compareReactionPaths';

type Conflict = Extract<Report, { kind: 'typeConflict' }>;
type Failure = Extract<Report, { kind: 'failure' }>;
type Declaration = Conflict | Failure;

/**
 * Order the surviving declaration reports together, between operation warnings and the settlement error (MODEL 432).
 * @param state - The engine's committed readings and authored declaration comparator.
 * @param reports - Warnings and failures already collected for this operation.
 * @param conflicts - The declaration conflicts found at the published readings.
 * @returns Reports in delivery order.
 */
export function orderGateReports(
  state: EngineState,
  reports: readonly Report[] = EMPTY_LIST,
  conflicts?: readonly Conflict[],
): readonly Report[] {
  if (!conflicts && (reports.length < 2 || !state.compiled.graph.contractGates))
    return reports;
  const declarations: Declaration[] = reports.filter(
    (report): report is Failure => report.kind === 'failure',
  );
  if (conflicts) declarations.push(...conflicts);
  declarations.sort((left, right) => compareDeclarations(state, left, right));
  const warnings = reports.filter(
    (report) =>
      report.kind !== 'failure' &&
      report.kind !== 'budget' &&
      report.kind !== 'recursiveShape',
  );
  const errors = reports.filter(
    (report) => report.kind === 'budget' || report.kind === 'recursiveShape',
  );
  return [...warnings, ...declarations, ...errors];
}

/** Use the authored clause's declaration, falling back to the reporting host's declaration. */
function declarationOf(state: EngineState, report: Declaration) {
  if (report.kind === 'typeConflict')
    return state.readings[report.ref]!.conflict!;
  const { contributions } = report.host.edge;
  return (
    contributions.find(
      (item) =>
        item.gates.some((gate) => gate.schemaPath === report.schemaPath) ||
        item.derived?.expression.schemaPath === report.schemaPath,
    ) ?? contributions[0]
  );
}

/** Order occurrences of a declaration by typed layout address, then authored clause. */
function compareDeclarations(
  state: EngineState,
  left: Declaration,
  right: Declaration,
): number {
  const order = state.compiled.compareContributions(
    declarationOf(state, left),
    declarationOf(state, right),
  );
  if (order) return order;
  const leftRef = left.kind === 'typeConflict' ? left.ref : left.host.ref;
  const rightRef = right.kind === 'typeConflict' ? right.ref : right.host.ref;
  const path = compareReactionPaths(
    state.readings[leftRef ?? -1]?.segments ?? [],
    state.readings[rightRef ?? -1]?.segments ?? [],
  );
  if (path || left.schemaPath === right.schemaPath) return path;
  return (left.schemaPath ?? $.Root) < (right.schemaPath ?? $.Root) ? -1 : 1;
}
