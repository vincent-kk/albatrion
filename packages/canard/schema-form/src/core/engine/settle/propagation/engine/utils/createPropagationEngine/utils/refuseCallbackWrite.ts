import { markReportSource } from '../../../../utils/reports/markReportSource';
import type { EngineState } from '../../../../types/engineState';

/**
 * Buffer a refused synchronous write for the callback currently executing.
 * @param state - The engine state holding the active resolver or injection layer.
 * @param path - The address requested by the callback.
 * @returns Whether a callback owns the write attempt and prevents it.
 */
export function refuseCallbackWrite(state: EngineState, path: string): boolean {
  if (state.resolvingForm) {
    (state.resolvingForm.inputReports ??= []).push({ kind: 'writeRefused', writer: 'resolver', path });
    return true;
  }
  const form = state.form;
  const reactions = form?.injections;
  const handler = reactions?.activeHandler;
  if (!form || !reactions || !handler) return false;
  if (handler.refusedPath === undefined) {
    handler.refusedPath = path;
    markReportSource(form, 'injection');
    (reactions.warnings ??= []).push({ kind: 'writeRefused', writer: 'handler', path, schemaPath: handler.rule.callback.schemaPath });
  }
  return true;
}
