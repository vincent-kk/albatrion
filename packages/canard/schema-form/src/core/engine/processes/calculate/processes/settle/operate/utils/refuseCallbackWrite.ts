import {
  FAILURE_SUBJECT_HANDLER,
  FAILURE_SUBJECT_RESOLVER,
  OPERATION_REPORT_WRITE_REFUSED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  REPORT_SOURCE_INJECTION,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { markReportSource } from '../../utils/reports/markReportSource';
import type { EngineState } from '../../../../structures/state/types/engineState';

/**
 * Buffer a refused synchronous write for the callback currently executing.
 * @param engineState - The engine state holding the active resolver or injection layer.
 * @param path - The address requested by the callback.
 * @returns Whether a callback owns the write attempt and prevents it.
 */
export function refuseCallbackWrite(engineState: EngineState, path: string): boolean {
  if (engineState.resolvingState) {
    (engineState.resolvingState.inputReports ??= []).push({ kind: OPERATION_REPORT_WRITE_REFUSED, writer: FAILURE_SUBJECT_RESOLVER, path });
    return true;
  }
  const state = engineState.state;
  const reactions = state?.injections;
  const handler = reactions?.activeHandler;
  if (!state || !reactions || !handler) return false;
  if (handler.refusedPath === undefined) {
    handler.refusedPath = path;
    markReportSource(state, REPORT_SOURCE_INJECTION);
    (reactions.warnings ??= []).push({ kind: OPERATION_REPORT_WRITE_REFUSED, writer: FAILURE_SUBJECT_HANDLER, path, schemaPath: handler.rule.callback.schemaPath });
  }
  return true;
}
