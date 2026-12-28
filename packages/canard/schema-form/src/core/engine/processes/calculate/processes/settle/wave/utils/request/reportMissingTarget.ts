import { OPERATION_REPORT_INJECT_TARGET } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { reportEntry } from './reportEntry';

/**
 * Report that an entry a handler returned has no place in the form.
 * @param state - The state; gains the report unless an earlier entry of the run failed.
 * @param entry - The address as the handler wrote it, its place in the return and the run that returned it.
 */
export function reportMissingTarget(
  state: State,
  entry: Pick<InjectionWrite, 'owner' | 'pointer' | 'place' | 'source'>,
): void {
  const { source, pointer } = entry;
  reportEntry(state, entry, {
    kind: OPERATION_REPORT_INJECT_TARGET,
    host: source.host,
    schemaPath: source.rule.declaration.schemaPath,
    targetPath: pointer,
  });
}
