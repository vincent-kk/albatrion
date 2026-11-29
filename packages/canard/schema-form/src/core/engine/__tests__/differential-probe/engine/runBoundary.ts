import { clone } from '@winglet/common-utils/object';

import {
  mountFieldNode,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';

import type { ProbeOperation } from '../types';
import { applyAction } from './applyAction';
import type { createEngine } from './createEngine';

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
  deliveries.length = changes.length = reports.length = 0;
  const intermediate: unknown[] = [];
  const started = performance.now();
  let error: unknown;
  try {
    if (isMount)
      mountFieldNode(root, undefined, undefined, { deferValidation: true });
    else if ('kind' in operation && operation.kind === 'reload-output')
      reloadFieldNodeForm(root, saved);
    else if ('kind' in operation && operation.kind === 'batch')
      root.batch(() => {
        for (const action of operation.writes) {
          applyAction(root, action, root.defaultValue);
          intermediate.push(clone(root.outputValue));
        }
      });
    else applyAction(root, operation, root.defaultValue);
  } catch (cause) {
    error = cause;
  }
  const elapsedMs = performance.now() - started;
  if (elapsedMs > 2000)
    throw new Error(`Engine operation exceeded time guard: ${elapsedMs} ms`);
  return { intermediate, error };
}
