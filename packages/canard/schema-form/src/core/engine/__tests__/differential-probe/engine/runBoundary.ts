import { clone } from '@winglet/common-utils/object';

import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import { collectFieldNodes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/collectFieldNodes';
import {
  mountFieldNode,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';
import type { PendingFormErrorRecord } from '@/schema-form/errors';

import { observeBoundaryExit } from '../../fixtures/observeBoundaryExit';
import type { BatchMemberReading, ProbeOperation } from '../types';
import { applyAction } from './applyAction';
import type { createEngine } from './createEngine';
import { readQueuedReport } from './runBoundary/readQueuedReport';

/**
 * Run one synchronous public operation and record its delivery window.
 * @param engine - Engine root and observers.
 * @param operation - Action, batch, or saved-output reload.
 * @param isMount - Whether to mount the built root.
 * @param saved - Snapshot used as input when this boundary reloads saved data.
 * @returns Public outputs read inside the batch and any thrown error.
 */
export function runBoundary(
  engine: ReturnType<typeof createEngine>,
  operation: ProbeOperation,
  isMount: boolean,
  saved: unknown,
) {
  const { root, deliveries, changes, reports } = engine;
  const runtime = readFieldNodeRuntime(root);
  deliveries.length = changes.length = reports.length = 0;
  const intermediate: BatchMemberReading[] = [];
  const reportMembers: PendingFormErrorRecord[][] = [];
  const isBatch = 'kind' in operation && operation.kind === 'batch';
  const exit = observeBoundaryExit(() => {
    if (isMount)
      mountFieldNode(root, undefined, undefined, { deferValidation: true });
    else if ('kind' in operation && operation.kind === 'reload-output')
      reloadFieldNodeForm(root, saved);
    else if ('kind' in operation && operation.kind === 'batch')
      root.batch(() => {
        for (const action of operation.writes) {
          const publishedCount = reports.length;
          const queuedCount = runtime.chainOccurrences?.length ?? 0;
          try {
            applyAction(root, action);
          } finally {
            reportMembers.push([
              ...reports.slice(publishedCount),
              ...(runtime.chainOccurrences
                ?.slice(queuedCount)
                .map(readQueuedReport) ?? []),
            ]);
          }
          intermediate.push({
            output: clone(root.outputValue),
            misfit: collectFieldNodes(root)
              .filter(({ isActive }) => isActive)
              .map(({ path, isMisfit }): [string, boolean] => [path, isMisfit])
              .sort(),
          });
        }
      });
    else applyAction(root, operation);
  });
  return {
    intermediate,
    exit,
    reportMembers: isBatch ? reportMembers : [reports.slice()],
  };
}
