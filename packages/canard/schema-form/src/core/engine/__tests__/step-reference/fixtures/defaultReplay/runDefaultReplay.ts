import {
  buildFieldNodeTree,
  isArrayNode,
  mountFieldNode,
  setContext,
} from '@/schema-form/core/surface';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { ValidationMode } from '../../../../types/state';
import type { ReplayProperties } from './captureReplayProperties';
import { replayObserver } from './defaultReplayObserver';
import { encodeReplayData } from './encodeReplayData';
import { labelAuthoredFunctions } from './labelAuthoredFunctions';
import type { ReplayReferences } from './ReplayReferences';
import type { ReplayFrame, ReplayScene } from './types';

/**
 * Mount a fresh form and replay its operations against that same root.
 * @param scene - Authored load inputs and subsequent public operations
 * @returns The trace, reporter deliveries, and public output after each operation
 */
export function runDefaultReplay(scene: ReplayScene) {
  const frames: ReplayFrame[] = [];
  const reports: unknown[] = [];
  const outcomes: ReplayProperties[] = [];
  const solves: ReplayProperties[] = [];
  const references: ReplayReferences = {
    objects: new WeakMap(), slots: new Set(), lookups: [], nextCapture: 0,
  };
  replayObserver.current = {
    frames,
    identities: new WeakMap(),
    next: 0,
    schemas: new Map(),
    contexts: new Map(),
    authored: labelAuthoredFunctions(scene),
    compiled: new Map(),
    outcomes,
    solves,
    captured: new WeakMap(),
    references,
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
    let thrownCode: FormErrorCode | undefined;
    try {
      mountFieldNode(root, undefined, undefined, { deferValidation: false });
    } catch (error) {
      if (
        !(error instanceof SchemaFormError) ||
        (error.code !== FormErrorCode.BudgetExceeded &&
          error.code !== FormErrorCode.RecursiveShapeDiverged)
      )
        throw error;
      thrown = encodeReplayData(error);
      thrownCode = error.code;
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
        else if (operation.kind === 'write') target.setValue(operation.value);
        else {
          if (!isArrayNode(target))
            throw new Error(`Replay array operation needs an array at ${operation.path}`);
          if (operation.kind === 'insert') target.insert(operation.index, operation.value);
          else if (operation.kind === 'remove') target.remove(operation.index);
          else {
            const value = target.remove(operation.from);
            target.insert(operation.to, value);
          }
        }
      }
      outputs.push(root.outputValue);
    }
    return {
      frames, reports, thrown, thrownCode, outputs, outcomes, solves, references,
      output: root.outputValue,
    };
  } finally {
    replayObserver.current = undefined;
  }
}
