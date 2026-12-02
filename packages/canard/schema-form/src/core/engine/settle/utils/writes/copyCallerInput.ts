import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { InputCopyState } from '../../types/inputCopyState';
import type { ModelValue } from '../../types/modelData';
import type { FieldSource } from '../../types/sourceState';
import { isPlainValueObject } from '../readings/isPlainValueObject';
import { readSlotStrategy } from '../sources/readSlotStrategy';
import { readSourceAt } from '../sources/readSourceAt';
import { readInputKeyOrder } from './readInputKeyOrder';
import { readInputTemplates } from './readInputTemplates';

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
 * Read an incoming value once into plain data, so a getter is never read twice in one call. The copy walks the input
 * depth first with an explicit stack, so input of any depth is copied before a depth bound inspects it.
 * @param value - Raw value at an engine input boundary
 * @param template - Template for the address, or the root when a path is supplied
 * @param path - Typed address or decoded pointer names relative to the template; every authored candidate orders declared keys
 * @param state - Starting solution and installed sources for this write, if available
 * @returns A copy of plain objects and arrays with each key read once (see `readInputKeyOrder`),
 * enumerable object keys, and array enumerability and holes kept. Other values, opaque objects and a container repeated on its own
 * copy path (a cycle) are returned as given
 * @throws What a getter or an own-key trap of the input throws
 */
export function copyCallerInput(value: ModelValue): ModelValue;
export function copyCallerInput(
  value: unknown,
  template?: BlueprintNode,
  path?: FieldPath | { readonly segments: readonly string[] },
  state?: InputCopyState,
): unknown;
export function copyCallerInput(
  value: unknown,
  template?: BlueprintNode,
  path?: FieldPath | { readonly segments: readonly string[] },
  state?: InputCopyState,
): unknown {
  const active = new Set<object>();
  const frames: CopyFrame[] = [];
  const enter = (
    input: unknown,
    templates: readonly BlueprintNode[] | undefined,
    source: FieldSource | undefined,
  ): unknown => {
    if (input === null || typeof input !== 'object' || active.has(input))
      return input;
    const list = isArray(input);
    if (!list && !isPlainValueObject(input)) return input;
    active.add(input);
    const copy: object = list ? new Array<unknown>(input.length) : {};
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
    Object.defineProperty(frame.copy, key, {
      value: enter(read, candidates, child),
      enumerable: !list || descriptor.enumerable,
      writable: true,
      configurable: true,
    });
  }
  return result;
}
