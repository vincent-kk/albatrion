import {
  buildFieldNodeTree,
  isArrayNode,
  mountFieldNode,
  setContext,
  SetValueOption,
} from '@/schema-form/core/surface';
import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { ValidationMode } from '../../../../types/state';
import type { ReplayProperties } from './captureReplayProperties';
import { readLateReplay } from './readLateReplay';
import { replayObserver } from './defaultReplayObserver';
import { encodeReplayData } from './encodeReplayData';
import { labelAuthoredFunctions } from './labelAuthoredFunctions';
import { observeHandedOut } from './observeHandedOut';
import type { ReplayReferences } from './ReplayReferences';
import type { ReplayFrame, ReplayScene } from './types';

/**
 * Mount a fresh form and replay its operations against that same root. What the engine hands out is observed in a
 * second replay on a fresh mount, run the first time `handedOut` is read: the compared run has no subscriptions,
 * and a probe sees only the compared run when `observe` comes from a bundle without it.
 * @param scene - Authored load inputs and subsequent public operations
 * @param observe - Runs the handed-out observation pass for the scene
 * @returns The trace, reporter deliveries, public output after each operation, and the handed-out channels
 */
export function runDefaultReplay(
  scene: ReplayScene,
  observe: (scene: ReplayScene) => HandedOutChannels = observeReplayHandedOut,
) {
  const result = replayOnce(scene);
  let channels: HandedOutChannels | undefined;
  return {
    ...result,
    get handedOut() { return (channels ??= observe(scene)); },
  };
}

/** The node, payload and output channels of the handed-out observation pass. */
type HandedOutChannels = ReturnType<typeof observeHandedOut>['channels'];

/**
 * The handed-out observation pass: a fresh mount whose nodes are subscribed at creation.
 * @param scene - Authored load inputs and subsequent public operations
 * @returns The handed-out channels
 */
function observeReplayHandedOut(scene: ReplayScene): HandedOutChannels {
  const consumer = observeHandedOut();
  replayOnce(scene, consumer);
  return consumer.channels;
}

/**
 * One mounted replay.
 * @param scene - Authored load inputs and subsequent public operations
 * @param consumer - Present in the observation pass: subscribes each node at creation and records after each step
 * @returns The trace, reporter deliveries, and public output after each operation
 */
function replayOnce(scene: ReplayScene, consumer?: ReturnType<typeof observeHandedOut>) {
  const frames: ReplayFrame[] = [];
  const reports: unknown[] = [];
  const outcomes: ReplayProperties[] = [];
  const solves: ReplayProperties[] = [];
  const publishedIsPrevious: (boolean | undefined)[] = [];
  const pendingFormulaCalls: string[] | undefined = scene.observeFormulaCalls ? [] : undefined;
  const pendingHeldFormulas: string[] | undefined = scene.observeHeldFormulas ? [] : undefined;
  const pendingHeldArgumentChanges: string[] | undefined = scene.observeHeldFormulas ? [] : undefined;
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
    publishedIsPrevious,
    created: consumer?.created,
    captured: new WeakMap(),
    references,
    formulaCalls: pendingFormulaCalls,
    heldFormulas: pendingHeldFormulas,
    heldFormulaArgumentChanges: pendingHeldArgumentChanges,
    ...(scene.latePaths && { late: {
      views: [], outcomes: [], edges: [], stages: [], borrowed: new Set<string>(), observedBorrowed: new Set<string>(),
    } }),
  };
  try {
    const root = buildFieldNodeTree({
      jsonSchema: scene.schema,
      defaultValue: scene.value,
      validationMode: ValidationMode.None,
      disableAutomaticWrites: scene.disableAutomaticWrites,
      context: scene.context,
      validator: scene.validator,
      errorReporter: {
        hasConsumer: () => !scene.recordOperationErrors,
        report(record) {
          reports.push(encodeReplayData(record));
        },
      },
    });
    let thrown: unknown;
    let thrownCode: string | undefined;
    try {
      if (scene.mount !== false)
        mountFieldNode(root, undefined, undefined, { deferValidation: false });
    } catch (error) {
      if (
        !scene.recordOperationErrors &&
        (!(error instanceof SchemaFormError) ||
          (error.code !== FormErrorCode.BudgetExceeded &&
            error.code !== FormErrorCode.RecursiveShapeDiverged))
      )
        throw error;
      thrown = encodeReplayData(error);
      thrownCode = error instanceof SchemaFormError ? error.code : undefined;
    }
    const outputs = [root.outputValue];
    consumer?.record(outputs[0]);
    const formulaCalls = pendingFormulaCalls && [pendingFormulaCalls.splice(0)];
    const heldFormulas = pendingHeldFormulas && [pendingHeldFormulas.splice(0)];
    const heldFormulaArgumentChanges = pendingHeldArgumentChanges && [pendingHeldArgumentChanges.splice(0)];
    const operationErrors: unknown[] = [];
    for (const operation of scene.operations ?? []) {
      let failure: unknown;
      try {
        if (operation.kind === 'context') setContext(root, operation.value);
        else {
          const target =
            operation.path === '' ? root : root.find(operation.path);
          if (!target)
            throw new Error(`Missing replay target ${operation.path}`);
          if (operation.kind === 'reset') target.resetSubtree();
          else if (operation.kind === 'write')
            target.setValue(
              operation.value,
              operation.merge ? SetValueOption.Merge : undefined,
            );
          else {
            if (!isArrayNode(target))
              throw new Error(
                `Replay array operation needs an array at ${operation.path}`,
              );
            if (operation.kind === 'insert')
              target.insert(operation.index, operation.value);
            else if (operation.kind === 'remove') target.remove(operation.index);
            else {
              const value = target.remove(operation.from);
              target.insert(operation.to, value);
            }
          }
        }
      } catch (error) {
        if (!scene.recordOperationErrors) throw error;
        failure = [
          error instanceof SchemaFormError,
          error instanceof Error ? error.constructor.name : undefined,
          encodeReplayData(error),
        ];
      }
      operationErrors.push(failure);
      outputs.push(root.outputValue);
      consumer?.record(outputs.at(-1));
      if (formulaCalls && pendingFormulaCalls) formulaCalls.push(pendingFormulaCalls.splice(0));
      if (heldFormulas && pendingHeldFormulas) heldFormulas.push(pendingHeldFormulas.splice(0));
      if (heldFormulaArgumentChanges && pendingHeldArgumentChanges)
        heldFormulaArgumentChanges.push(pendingHeldArgumentChanges.splice(0));
    }
    const late = scene.latePaths && readLateReplay(replayObserver.current, scene.latePaths, scene.lateStage);
    return {
      frames, reports, thrown, thrownCode, outputs, outcomes, solves, references, operationErrors,
      publishedIsPrevious,
      late, lateBorrowed: [...(replayObserver.current.late?.borrowed ?? [])],
      formulaCalls,
      heldFormulas,
      heldFormulaArgumentChanges,
      observedBorrowed: [...(replayObserver.current.late?.observedBorrowed ?? [])],
      output: root.outputValue,
    };
  } finally {
    replayObserver.current = undefined;
  }
}
