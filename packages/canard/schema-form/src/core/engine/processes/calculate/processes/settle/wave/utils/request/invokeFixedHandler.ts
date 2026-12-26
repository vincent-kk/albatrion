import {
  FAILURE_SUBJECT_HANDLER,
  OPERATION_REPORT_FAILURE,
  OPERATION_REPORT_INJECT_TARGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { copyCallerInput } from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/writes/copyCallerInput';
import { REPORT_SOURCE_INJECTION } from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type {
  InjectionState,
  InjectionWrite,
} from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import { markReportSource } from '../../../utils/reports/markReportSource';
import type { HandlerFiring } from '../../types/handlerFiring';
import { collectValidatedWrites } from './invokeFixedHandler/collectValidatedWrites';
import { readValidatedReturn } from './invokeFixedHandler/readValidatedReturn';
import { readInjectionSite } from './readInjectionSite';

/**
 * Run one handler and take the writes it returns. An address no declaration offers is reported and its entry alone is
 * void; a handler that throws, or attempts a write of its own, writes nothing.
 * @param state - The state at the start of the wave; gains or loses the report of this handler.
 * @param firing - The handler and its field.
 * @param output - The root output as the wave starts.
 * @returns The ordered writes; an entry given as `undefined` clears its address.
 */
export function invokeFixedHandler(
  state: State,
  { owner, rule, path }: HandlerFiring,
  output: unknown,
): InjectionWrite[] {
  const injectionState = state.injections!;
  const { schemaPath } = rule.declaration;
  const site = readInjectionSite(state, { owner, path, schemaPath }, output);
  const host = { path: site.path, edge: site.self.edge };
  const key = `${owner}:${rule.rank}`;
  const guarded: NonNullable<InjectionState['activeHandler']> = { rule };
  injectionState.activeHandler = guarded;
  let writes: InjectionWrite[] = [];
  let report:
    | Extract<Report, { kind: 'failure' | 'injectTarget' | 'virtualValues' }>
    | undefined;
  try {
    const value = copyCallerInput(readAtPath(output, path));
    const returned = rule.callback.handle(value, site);
    if (guarded.refusedPath === undefined) {
      const { entries, missing } = readValidatedReturn(state, path, returned);
      const collected = collectValidatedWrites(
        entries,
        { host, schemaPath },
        owner,
      );
      writes = collected.writes;
      report =
        missing === undefined
          ? collected.shapeFailure
          : {
              kind: OPERATION_REPORT_INJECT_TARGET,
              host,
              schemaPath,
              targetPath: missing,
            };
    }
  } catch (cause) {
    writes = [];
    report = {
      kind: OPERATION_REPORT_FAILURE,
      subject: FAILURE_SUBJECT_HANDLER,
      host,
      schemaPath,
      cause,
    };
  } finally {
    injectionState.activeHandler = undefined;
  }
  if (report) {
    (injectionState.failures ??= new Map()).set(key, {
      owner,
      rule,
      report,
      path,
    });
    markReportSource(state, REPORT_SOURCE_INJECTION);
  } else injectionState.failures?.delete(key);
  return writes;
}
