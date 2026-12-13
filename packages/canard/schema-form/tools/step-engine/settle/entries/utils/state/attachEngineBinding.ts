import type { FieldNodeRecord } from '../../../../record';
import { buildGuard, describeBlueprint } from '../../../blueprintInput';
import { createPropagationEngine } from '../../../propagation';
import type { EngineBinding } from '../../types/engineBinding';

/**
 * Create the engine of a root from its blueprint's `FormInput` and bind the root record to the root lifetime. Attaching
 * binds and operates nothing: the first operation is the caller's, with the caller's options, as the product's store
 * attaches with an empty store and runs no operation (attachRecordSettlement.ts:20-23, createSettlementState.ts:24-37).
 * @param root - The root record; its runtime's settlement state becomes the binding.
 * @param value - The engine's initial data: the first mount's load data, or the runtime's load snapshot.
 * @returns The binding.
 * @throws Error naming the first unsupported feature when the form is outside the engine's scope
 */
export function attachEngineBinding<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown): EngineBinding<Self> {
  const runtime = root.runtime;
  const engine = createPropagationEngine(describeBlueprint(runtime.blueprint), {
    initialData: value, context: runtime.context ?? {}, guard: buildGuard(runtime.blueprint, runtime.validator),
  });
  if ('unsupported' in engine) throw new Error(`unsupported: ${engine.unsupported}`);
  const state: EngineBinding<Self> = {
    engine,
    binding: { records: new Map([[engine.rootRef, root]]), refs: new WeakMap([[root, engine.rootRef]]), schemas: new WeakMap(), readings: new Map() },
  };
  runtime.settlementState = state;
  runtime.refuseSettlementCallbackWrite = (path) => engine.refuseCallbackWrite(path);
  return state;
}
