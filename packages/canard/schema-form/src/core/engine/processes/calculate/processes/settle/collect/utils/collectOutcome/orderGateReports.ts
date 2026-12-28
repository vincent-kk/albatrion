import {
  OPERATION_REPORT_BUDGET,
  OPERATION_REPORT_TYPE_CONFLICT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { compareReactionPaths } from '../compareReactionPaths';

type Conflict = Extract<Report, { kind: 'typeConflict' }>;
/** What an authored rule did wrong: it threw, or a handler named a target or gave a group what the form cannot have. */
type Failure = Extract<Report, { readonly host: unknown }>;
type Declaration = Conflict | Failure;

/**
 * Order the surviving declaration reports together, those of handlers included, between operation warnings and the
 * settlement error.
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
  if (!conflicts && reports.length < 2) return reports;
  const declarations: Declaration[] = reports.filter(isFailure);
  if (conflicts) declarations.push(...conflicts);
  declarations.sort((left, right) =>
    compareDeclarations(engineState, left, right),
  );
  const warnings = reports.filter(
    (report) =>
      !isFailure(report) && report.kind !== OPERATION_REPORT_BUDGET,
  );
  const errors = reports.filter(
    (report) => report.kind === OPERATION_REPORT_BUDGET,
  );
  return [...warnings, ...declarations, ...errors];
}

/** Tell whether a report is about an authored rule at a host. */
function isFailure(report: Report): report is Failure {
  return 'host' in report;
}

/** Use the authored clause's declaration, falling back to the reporting host's declaration. */
function declarationOf(engineState: EngineState, report: Declaration) {
  if (report.kind === OPERATION_REPORT_TYPE_CONFLICT)
    return engineState.readings.get(report.ref)!.conflict!;
  const { contributions } = report.host.edge;
  return (
    contributions.find(
      (item) =>
        item.gates.some((gate) => gate.schemaPath === report.schemaPath) ||
        item.derived?.expression.schemaPath === report.schemaPath ||
        item.inject?.schemaPath === report.schemaPath ||
        (item.flags &&
          Object.values(item.flags).some(
            (flag) =>
              typeof flag === 'object' && flag.schemaPath === report.schemaPath,
          )),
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
  const leftRef =
    left.kind === OPERATION_REPORT_TYPE_CONFLICT ? left.ref : left.host.ref;
  const rightRef =
    right.kind === OPERATION_REPORT_TYPE_CONFLICT ? right.ref : right.host.ref;
  const path = compareReactionPaths(
    engineState.readings.get(leftRef ?? -1)?.segments ?? [],
    engineState.readings.get(rightRef ?? -1)?.segments ?? [],
  );
  if (path || left.schemaPath === right.schemaPath) return path;
  return (left.schemaPath ?? $.Root) < (right.schemaPath ?? $.Root) ? -1 : 1;
}
