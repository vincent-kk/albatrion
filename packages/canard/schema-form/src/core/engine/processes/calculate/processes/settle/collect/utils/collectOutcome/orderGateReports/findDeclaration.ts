import { OPERATION_REPORT_TYPE_CONFLICT } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { selectSuppliers } from '../../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import { listGates } from '../../../../../../structures/contract/utils/declarations/listGates';
import { readSupplierFacts } from '../../../../../../structures/contract/utils/declarations/readSupplierFacts';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import type { DeclarationReport } from '../../../../../../structures/state/types/operationReports';
import type { State } from '../../../../../../structures/state/types/state';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';

/**
 * Find the declaration that holds the clause a report is about, or the first one of the field. A definition can have several
 * declarations there, which stand in different ways. For a condition the last one that applies counts, for a setting the last one
 * that gives settings: a branch that nothing chooses gives none beside another shape.
 */
export function findDeclaration(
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
