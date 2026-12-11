import type { FieldNodeRecord } from '../../../../record';
import { describeBlueprint } from '../../../blueprintInput';
import { createPropagationEngine } from '../../../propagation';
import type { OperationInput } from '../../../types/engineContract/formEngine';
import type { EngineBinding } from '../../types/engineBinding';

/**
 * Create the engine of a root from its blueprint's `FormInput`, bind the root record to the root lifetime and operate
 * the mount (a load of scope `mount`), holding its outcome unpublished: an attachment publishes nothing, as the
 * product's store attaches at any first entry (attachRecordSettlement.ts:13-32); the mount entry publishes it alone,
 * any other entry with its own operation's outcome.
 * @param root - The root record; its runtime's settlement state becomes the binding and its load snapshot the original.
 * @param value - The mount's load data.
 * @returns The binding, holding the mount.
 * @throws Error naming the first unsupported feature when the form is outside the engine's scope
 */
export function attachEngineBinding<Self extends FieldNodeRecord<Self>>(root: Self, value: unknown): EngineBinding<Self> {
  const runtime = root.runtime;
  const engine = createPropagationEngine(describeBlueprint(runtime.blueprint), { initialData: value, context: runtime.context ?? {} });
  if ('unsupported' in engine) throw new Error(`unsupported: ${engine.unsupported}`);
  const state: EngineBinding<Self> = {
    engine,
    binding: { records: new Map([[engine.rootRef, root]]), refs: new WeakMap([[root, engine.rootRef]]), schemas: new WeakMap(), readings: new Map() },
  };
  runtime.settlementState = state;
  runtime.refuseSettlementCallbackWrite = (path) => engine.refuseCallbackWrite(path);
  const input: OperationInput = { kind: 'load', scope: 'mount', value };
  const outcome = engine.operate(input, { disableAutomaticWrites: false, unsetOnInactive: runtime.unsetOnInactive === true, resolvers: [] });
  runtime.loadSnapshot = engine.readOriginal(engine.rootRef);
  if (outcome.kind === 'settled') state.heldMount = { input, outcome };
  return state;
}
