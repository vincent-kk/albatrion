import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { PlacedReport } from '../../../../../structures/state/types/operationReports';
import { readFailureAddress } from './readFailureAddress';

/**
 * Collect runtime failures of selected formula identities.
 * @param engineState - The mounted state and its lifetime refs.
 * @returns Each formula failure still recorded at the boundary.
 */
export function collectSelectedFailures(
  engineState: EngineState,
): PlacedReport[] {
  const { state } = engineState;
  const placed: PlacedReport[] = [];
  for (const [id, failures] of state?.selectedFailures ?? []) {
    const host = readFailureAddress(engineState, state!, id);
    for (const [{ schemaPath }, cause] of failures)
      placed.push({
        id,
        report: {
          kind: OPERATION_REPORT_FAILURE,
          subject: CONTROL_KEY.derived,
          host,
          schemaPath,
          cause,
        },
      });
  }
  return placed;
}
