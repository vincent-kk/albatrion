import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { indexMisfitPaths } from '../utils/indexMisfitPaths';
import { publishMisfitStates } from '../utils/publishMisfitStates';
import { publishRecordWarnings } from '../utils/publishRecordWarnings';

/**
 * Step P6 of the table for `misfitNotices`: the installed lifetimes' misfit marks, then each
 * record's MISFIT and NON_JSON_WHOLE_VALUE warnings in one pass per record, the MISFIT warnings joined to those of
 * earlier members of an open batch, then the misfit path index at the commit number the runtime-facts step installed.
 * @param scope - The outcome's publication scope, after the readings and runtime-facts steps.
 */
export function publishOutcomeMisfits<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const runtime = scope.target.rootNode.runtime;
  publishMisfitStates(scope.published, scope.delivery);
  const warnings = publishRecordWarnings(scope.binding, scope.published, scope.engine, scope.outcome.misfitNotices, scope.kind, scope.delivery);
  const earlier = runtime.batchDepth && runtime.pendingPublication ? (runtime.misfitRecords ?? EMPTY_ARRAY) : EMPTY_ARRAY;
  runtime.misfitRecords = warnings.length ? Object.freeze([...earlier, ...warnings]) : earlier;
  indexMisfitPaths(runtime, scope.commitNumber);
}
