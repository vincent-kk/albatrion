import { OPERATION_REPORT_INJECT_TARGET } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { REPORT_SOURCE_INJECTION } from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { markReportSource } from '../../../utils/reports/markReportSource';

/**
 * Report that an entry a handler returned has no place in the form. A run of a handler has one report, the first one.
 * @param state - The state; gains the report, which lasts until the handler runs again.
 * @param entry - The address as the handler wrote it, and the run that returned it.
 */
export function reportMissingTarget(
  state: State,
  { owner, pointer, source }: Pick<InjectionWrite, 'owner' | 'pointer' | 'source'>,
): void {
  const { rule, path, host } = source;
  const failures = (state.injections!.failures ??= new Map());
  const key = `${owner}:${rule.rank}`;
  if (failures.has(key)) return;
  failures.set(key, {
    owner,
    rule,
    path,
    report: {
      kind: OPERATION_REPORT_INJECT_TARGET,
      host,
      schemaPath: rule.declaration.schemaPath,
      targetPath: pointer,
    },
  });
  markReportSource(state, REPORT_SOURCE_INJECTION);
}
