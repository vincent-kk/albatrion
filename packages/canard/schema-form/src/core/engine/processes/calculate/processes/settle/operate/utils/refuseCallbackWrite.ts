import { OPERATION_REPORT_WRITE_REFUSED } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { EngineState } from '../../../../structures/state/types/engineState';

/**
 * Refuse a write that a function the form called attempts while an input settles, and keep a report of it: one for each
 * run of a handler, and one for each address any other function writes in the input.
 * @param engineState - The engine state; its form gains the report.
 * @param path - The address of the write.
 * @returns Whether an input is settling, so the write must not start.
 */
export function refuseCallbackWrite(
  engineState: EngineState,
  path: string,
): boolean {
  if (!engineState.isSettling) return false;
  const state = engineState.state!;
  const refused = (state.refusedWrites ??= []);
  const handler = state.injections?.activeHandler;
  const isReported = handler
    ? handler.refusedPath !== undefined
    : refused.some((report) => !report.schemaPath && report.path === path);
  if (isReported) return true;
  if (handler) handler.refusedPath = path;
  refused.push({
    kind: OPERATION_REPORT_WRITE_REFUSED,
    path,
    schemaPath: handler?.rule.callback.schemaPath,
  });
  return true;
}
