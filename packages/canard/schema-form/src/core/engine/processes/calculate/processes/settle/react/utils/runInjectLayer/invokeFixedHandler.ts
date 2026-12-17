import { markReportSource } from '../../../utils/reports/markReportSource';
import { copyCallerInput } from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/writes/copyCallerInput';
import {
  FAILURE_SUBJECT_HANDLER,
  OPERATION_REPORT_FAILURE,
  OPERATION_REPORT_INJECT_TARGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import {
  REPORT_SOURCE_INJECTION,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { State } from '../../../../../structures/state/types/state';
import type { InjectionRule, InjectionState, InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { ReactionAncestry, ReactionRequest } from '../../../../../structures/state/types/reactionLineage';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import { collectValidatedWrites } from './invokeFixedHandler/collectValidatedWrites';
import { readValidatedReturn } from './invokeFixedHandler/readValidatedReturn';
import { readInjectionSite } from './readInjectionSite';

/**
 * Invoke a charged handler and validate its whole return against the frozen layer (MODEL 268).
 * @param state - The completed solution and operation report sink.
 * @param request - The approved firing.
 * @param rule - The firing's callback.
 * @param ancestry - The admitted charge that the effective entries will carry.
 * @param output - The immutable layer output.
 * @returns The ordered writes, or an empty list when the return is refused.
 */
export function invokeFixedHandler(state: State, request: ReactionRequest, rule: InjectionRule, ancestry: ReactionAncestry, output: unknown): InjectionWrite[] {
  const injectionState = state.injections!;
  const site = readInjectionSite(state, request, output);
  const host = { path: site.path, edge: site.self.edge };
  const key = `${request.owner}:${rule.rank}`;
  const schemaPath = request.schemaPath;
  const guarded: NonNullable<InjectionState['activeHandler']> = { rule };
  injectionState.activeHandler = guarded;
  let writes: InjectionWrite[] = [];
  let report: Extract<Report, { kind: 'failure' | 'injectTarget' | 'virtualValues' }> | undefined;
  try {
    const value = copyCallerInput(readAtPath(output, request.path));
    const returned = rule.callback.handle(value, site);
    const validated = readValidatedReturn(state, request.path, returned);
    if (typeof validated === 'string') {
      if (guarded.refusedPath === undefined) report = { kind: OPERATION_REPORT_INJECT_TARGET, host, schemaPath, targetPath: validated };
    } else if (guarded.refusedPath === undefined) {
      const collected = collectValidatedWrites(validated, host, { owner: request.owner, ancestry, origin: { sourcePath: host.path, schemaPath } });
      writes = collected.writes;
      report = collected.shapeFailure;
    }
  } catch (cause) {
    report = { kind: OPERATION_REPORT_FAILURE, subject: FAILURE_SUBJECT_HANDLER, host, schemaPath, cause };
  } finally {
    injectionState.activeHandler = undefined;
  }
  if (report) {
    (injectionState.failures ??= new Map()).set(key, { owner: request.owner, rule, report, path: request.path });
    markReportSource(state, REPORT_SOURCE_INJECTION);
  } else injectionState.failures?.delete(key);
  return writes;
}
