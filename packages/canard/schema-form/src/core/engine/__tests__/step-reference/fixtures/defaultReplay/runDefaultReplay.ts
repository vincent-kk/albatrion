import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { ValidationMode } from '../../../../types/state';
import { replayObserver } from './defaultReplayObserver';
import { encodeReplayData } from './encodeReplayData';
import type { ReplayFrame, ReplayScene } from './types';

/**
 * Load a fresh form and keep snapshots independent of later engine mutations.
 * @param scene - Authored schema and caller load value
 * @returns The operation trace, actual reporter deliveries, and the final public output
 */
export function runDefaultReplay(scene: ReplayScene) {
  const frames: ReplayFrame[] = [];
  const reports: unknown[] = [];
  replayObserver.current = { frames, identities: new WeakMap(), next: 0 };
  try {
    const root = buildFieldNodeTree({
      jsonSchema: scene.schema,
      defaultValue: scene.value,
      validationMode: ValidationMode.None,
      disableAutomaticWrites: scene.disableAutomaticWrites,
      errorReporter: {
        hasConsumer: () => true,
        report(record) {
          reports.push(encodeReplayData(record));
        },
      },
    });
    let thrown: unknown;
    try {
      mountFieldNode(root, undefined, undefined, { deferValidation: false });
    } catch (error) {
      if (
        !(error instanceof SchemaFormError) ||
        error.code !== FormErrorCode.BudgetExceeded
      )
        throw error;
      thrown = encodeReplayData(error);
    }
    return { frames, reports, thrown, output: root.outputValue };
  } finally {
    replayObserver.current = undefined;
  }
}
