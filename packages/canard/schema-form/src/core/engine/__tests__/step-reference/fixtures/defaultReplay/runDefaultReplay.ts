import {
  buildFieldNodeTree,
  mountFieldNode,
  setContext,
} from '@/schema-form/core/surface';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { ValidationMode } from '../../../../types/state';
import { replayObserver } from './defaultReplayObserver';
import { encodeReplayData } from './encodeReplayData';
import type { ReplayFrame, ReplayScene } from './types';

/**
 * Mount a fresh form and replay its operations against that same root.
 * @param scene - Authored load inputs and subsequent public operations
 * @returns The trace, reporter deliveries, and public output after each operation
 */
export function runDefaultReplay(scene: ReplayScene) {
  const frames: ReplayFrame[] = [];
  const reports: unknown[] = [];
  replayObserver.current = {
    frames,
    identities: new WeakMap(),
    next: 0,
    schemas: new Map(),
    contexts: new Map(),
  };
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
    const outputs = [root.outputValue];
    for (const operation of scene.operations ?? []) {
      if (operation.kind === 'context') setContext(root, operation.value);
      else {
        const target =
          operation.path === '' ? root : root.find(operation.path);
        if (!target)
          throw new Error(`Missing replay target ${operation.path}`);
        if (operation.kind === 'reset') target.resetSubtree();
        else target.setValue(operation.value);
      }
      outputs.push(root.outputValue);
    }
    return { frames, reports, thrown, outputs, output: root.outputValue };
  } finally {
    replayObserver.current = undefined;
  }
}
