import {
  FAILURE_SUBJECT_HANDLER,
  OPERATION_REPORT_FAILURE,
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
import { reportMissingTarget } from './reportMissingTarget';

/**
 * Run one handler and take the writes it returns. An address the form's data cannot have is reported and its entry alone
 * is void; a handler that throws, or attempts a write of its own, writes nothing.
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
  const source = { rule, path, host };
  let missing: string | undefined;
  const guarded: NonNullable<InjectionState['activeHandler']> = { rule };
  injectionState.activeHandler = guarded;
  let writes: InjectionWrite[] = [];
  let report:
    | Extract<Report, { kind: 'failure' | 'virtualValues' }>
    | undefined;
  try {
    const value = copyCallerInput(readAtPath(output, path));
    const returned = rule.callback.handle(value, site);
    if (guarded.refusedPath === undefined) {
      const validated = readValidatedReturn(state, path, returned);
      const collected = collectValidatedWrites(
        validated.entries,
        source,
        owner,
      );
      writes = collected.writes;
      missing = validated.missing;
      if (missing === undefined) report = collected.shapeFailure;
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
  injectionState.failures?.delete(key);
  if (missing !== undefined)
    reportMissingTarget(state, { owner, pointer: missing, source });
  if (report) {
    (injectionState.failures ??= new Map()).set(key, {
      owner,
      rule,
      report,
      path,
    });
    markReportSource(state, REPORT_SOURCE_INJECTION);
  }
  return writes;
}
