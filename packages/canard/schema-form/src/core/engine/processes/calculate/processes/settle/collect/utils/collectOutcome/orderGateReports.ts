import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  OPERATION_REPORT_BUDGET,
  OPERATION_REPORT_FAILURE,
  OPERATION_REPORT_RECURSIVE_SHAPE,
  OPERATION_REPORT_TYPE_CONFLICT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { compareReactionPaths } from '../../../utils/budget/compareReactionPaths';

type Conflict = Extract<Report, { kind: 'typeConflict' }>;
type Failure = Extract<Report, { kind: 'failure' }>;
type Declaration = Conflict | Failure;

/**
 * Order the surviving declaration reports together, between operation warnings and the settlement error (MODEL 432).
 * @param engineState - The engine's committed readings and authored declaration comparator.
 * @param reports - Warnings and failures already collected for this operation.
 * @param conflicts - The declaration conflicts found at the published readings.
 * @returns Reports in delivery order.
 */
export function orderGateReports(
  engineState: EngineState,
  reports: readonly Report[] = EMPTY_LIST,
  conflicts?: readonly Conflict[],
): readonly Report[] {
  if (!conflicts && (reports.length < 2 || !engineState.compiled.graph.contractGates))
    return reports;
  const declarations: Declaration[] = reports.filter(
    (report): report is Failure => report.kind === OPERATION_REPORT_FAILURE,
  );
  if (conflicts) declarations.push(...conflicts);
  declarations.sort((left, right) => compareDeclarations(engineState, left, right));
  const warnings = reports.filter(
    (report) =>
      report.kind !== OPERATION_REPORT_FAILURE &&
      report.kind !== OPERATION_REPORT_BUDGET &&
      report.kind !== OPERATION_REPORT_RECURSIVE_SHAPE,
  );
  const errors = reports.filter(
    (report) => report.kind === OPERATION_REPORT_BUDGET || report.kind === OPERATION_REPORT_RECURSIVE_SHAPE,
  );
  return [...warnings, ...declarations, ...errors];
}

/** Use the authored clause's declaration, falling back to the reporting host's declaration. */
function declarationOf(engineState: EngineState, report: Declaration) {
  if (report.kind === OPERATION_REPORT_TYPE_CONFLICT)
    return engineState.readings[report.ref]!.conflict!;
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
  engineState: EngineState,
  left: Declaration,
  right: Declaration,
): number {
  const order = engineState.compiled.compareContributions(
    declarationOf(engineState, left),
    declarationOf(engineState, right),
  );
  if (order) return order;
  const leftRef = left.kind === OPERATION_REPORT_TYPE_CONFLICT ? left.ref : left.host.ref;
  const rightRef = right.kind === OPERATION_REPORT_TYPE_CONFLICT ? right.ref : right.host.ref;
  const path = compareReactionPaths(
    engineState.readings[leftRef ?? -1]?.segments ?? [],
    engineState.readings[rightRef ?? -1]?.segments ?? [],
  );
  if (path || left.schemaPath === right.schemaPath) return path;
  return (left.schemaPath ?? $.Root) < (right.schemaPath ?? $.Root) ? -1 : 1;
}
