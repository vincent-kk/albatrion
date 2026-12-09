// Frozen for judge W from src/core/engine/settle/utils/writes/copyCallerInput.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { InputCopyState } from '@/schema-form/core/engine/settle/types/inputCopyState';
import type { ModelLeaf, ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { FieldSource } from '@/schema-form/core/engine/settle/types/sourceState';
import { isPlainValueObject } from '../readings/isPlainValueObject';
import { readSlotStrategy } from '../sources/readSlotStrategy';
import { readSourceAt } from '../sources/readSourceAt';
import { readInputKeyOrder } from './readInputKeyOrder';
import { readInputTemplates } from './readInputTemplates';

/** Signals one back edge on the recognized input path without storing any of its containers. */
export const CYCLIC_INPUT = Symbol('cyclic model input');

/** One container being copied: the caller's original, its copy and the keys still to read. */
interface CopyFrame {
  /** Caller's container, read once key by key. */
  readonly source: object;
  /** Plain copy receiving the read values. */
  readonly copy: object;
  /** Keys in the order the write recognizes them, each with all its child templates. */
  readonly keys: ReturnType<typeof readInputKeyOrder>;
  /** Address supplying child slots when this input is split. */
  readonly binding?: FieldSource;
  /** Next key to read. */
  index: number;
}

/**
 * Identify data that has no model children and is kept by identity.
 * @param value - Value presented at the input boundary
 * @returns Whether the value is outside the two traversed container kinds
 */
function isModelLeaf(value: unknown): value is ModelLeaf {
  return !isArray(value) && !isPlainValueObject(value);
}

/**
 * Read an incoming value once into plain data, so a getter is never read twice in one call. The copy walks the input
 * depth first with an explicit stack, so input of any depth is copied before a depth bound inspects it.
 * @param value - Raw value at an engine input boundary
 * @param template - Template for the address, or the root when a path is supplied
 * @param path - Typed address or decoded pointer names relative to the template; every authored candidate orders declared keys
 * @param state - Starting solution and installed sources for this write, if available
 * @returns A copy of plain objects and arrays with each key read once (see `readInputKeyOrder`),
 * enumerable object keys, and array enumerability and holes kept. Leaves are returned as given.
 * A recognized back edge returns `CYCLIC_INPUT` for the whole proposal.
 * @throws What a getter or an own-key trap of the input throws
 */
export function copyCallerInput(
  value: unknown,
  template?: BlueprintNode,
  path?: FieldPath | { readonly segments: readonly string[] },
  state?: InputCopyState,
): ModelValue {
  const active = new Set<object>();
  const frames: CopyFrame[] = [];
  const enter = (
    input: unknown,
    templates: readonly BlueprintNode[] | undefined,
    source: FieldSource | undefined,
  ): ModelValue => {
    if (isModelLeaf(input)) return input;
    const list = isArray(input);
    if (active.has(input)) return CYCLIC_INPUT;
    active.add(input);
    const copy: ModelValue[] | Record<string, ModelValue> = list
      ? new Array<ModelValue>(input.length)
      : {};
    const strategy =
      source && state && readSlotStrategy(source, state.baseline, templates);
    frames.push({
      source: input,
      binding: strategy === 'terminal' ? undefined : source,
      copy,
      keys: readInputKeyOrder(input, list, templates, strategy),
      index: 0,
    });
    return copy;
  };
  const fromPointer = path !== undefined && 'segments' in path;
  const input =
    template && value !== null && typeof value === 'object'
      ? readInputTemplates(
          template,
          fromPointer ? path.segments : (path ?? []),
          fromPointer,
          state,
        )
      : undefined;
  const result = enter(value, input?.templates, input?.source);
  if (result === CYCLIC_INPUT) return result;
  while (frames.length > 0) {
    const frame = frames[frames.length - 1];
    if (frame.index === frame.keys.length) {
      active.delete(frame.source);
      frames.pop();
      continue;
    }
    const [key, candidates] = frame.keys[frame.index++];
    const descriptor = Object.getOwnPropertyDescriptor(frame.source, key);
    if (!descriptor) continue;
    const read =
      'value' in descriptor
        ? descriptor.value
        : descriptor.get?.call(frame.source);
    const list = isArray(frame.copy);
    const parent = frame.binding;
    const child =
      parent &&
      state &&
      candidates?.[0] &&
      read !== null &&
      typeof read === 'object'
        ? readSourceAt(
            state.sources,
            candidates[0],
            [...parent.path, list ? Number(key) : key],
            parent,
          )
        : undefined;
    const copied = enter(read, candidates, child);
    if (copied === CYCLIC_INPUT) return copied;
    Object.defineProperty(frame.copy, key, {
      value: copied,
      enumerable: !list || descriptor.enumerable,
      writable: true,
      configurable: true,
    });
  }
  return result;
}
