import type { EngineState } from '../../../../structures/state/types/engineState';
import type { PlacedReport } from '../../../../structures/state/types/operationReports';
import { readRef } from '../../utils/lifetimes/readRef';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';

/**
 * List the failures of handlers that survive.
 * @param engineState - The engine after the settlement, committed or about to be discarded.
 * @returns The injection reports, in the order the handlers failed.
 */
export function collectInjectionReports(
  engineState: EngineState,
): PlacedReport[] {
  const { state } = engineState;
  const placed: PlacedReport[] = [];
  for (const { owner: id, report } of state?.injections?.failures?.values() ??
    []) {
    const ref = readRef(engineState, state!, id);
    placed.push({
      id,
      report:
        ref < 0 || !state!.live[id]
          ? report
          : { ...report, host: { ...report.host, ref: toOccurrenceRef(ref) } },
    });
  }
  return placed;
}
