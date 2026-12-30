import {
  FAILURE_SUBJECT_HANDLER,
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { copyCallerInput } from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/writes/copyCallerInput';

import type {
  InjectionState,
  InjectionWrite,
} from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import type { HandlerFiring } from '../../types/handlerFiring';
import { collectValidatedWrites } from './invokeFixedHandler/collectValidatedWrites';
import { readValidatedReturn } from './invokeFixedHandler/readValidatedReturn';
import { readInjectionSite } from './readInjectionSite';
import { type HandlerReport, reportEntry } from './reportEntry';
import { reportMissingTarget } from './reportMissingTarget';

/** The place of a handler that threw: none of its entries is read, so nothing it returned can fail first. */
const BEFORE_EVERY_ENTRY = -1;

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
  const guarded: NonNullable<InjectionState['activeHandler']> = { rule };
  const site = readInjectionSite(
    state,
    { owner, path, schemaPath },
    output,
    () => injectionState.activeHandler === guarded,
  );
  const host = { path: site.path, edge: site.self.edge };
  const source = { rule, host };
  injectionState.activeHandler = guarded;
  injectionState.failures?.delete(`${owner}:${schemaPath}`);
  const fail = (place: number, report: HandlerReport) =>
    reportEntry(state, { owner, source, place }, report);
  let writes: InjectionWrite[] = [];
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
      const { missing } = validated;
      const { shapeFailure } = collected;
      if (missing) reportMissingTarget(state, { owner, source, ...missing });
      if (shapeFailure) fail(shapeFailure.place, shapeFailure.report);
    }
  } catch (cause) {
    writes = [];
    fail(BEFORE_EVERY_ENTRY, {
      kind: OPERATION_REPORT_FAILURE,
      subject: FAILURE_SUBJECT_HANDLER,
      host,
      schemaPath,
      cause,
    });
  } finally {
    injectionState.activeHandler = undefined;
  }
  return writes;
}
