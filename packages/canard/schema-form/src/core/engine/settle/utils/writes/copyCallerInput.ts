import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../blueprint';
import { readInputKeyOrder } from './readInputKeyOrder';

/** One container being copied: the caller's original, its copy and the keys still to read. */
interface CopyFrame {
  /** Caller's container, read once key by key. */
  readonly source: object;
  /** Plain copy receiving the read values. */
  readonly copy: object;
  /** Keys in the order the write recognizes them, each with all its child templates. */
  readonly keys: ReturnType<typeof readInputKeyOrder>;
  /** Next key to read. */
  index: number;
}

/**
 * Read a caller's input once into plain data, so a getter is never read twice in one call. The copy walks the input
 * depth first with an explicit stack, so input of any depth is copied before a depth bound inspects it.
 * @param value - Raw caller value or an updater's result
 * @param template - Template the value is written to; it orders the reads of declared keys first
 * @returns A copy of plain objects and arrays with each key read once (see `readInputKeyOrder`),
 * its enumerability and the array holes kept; other values, opaque objects and a container repeated on its own
 * copy path (a cycle) are returned as given
 * @throws What a getter or an own-key trap of the input throws
 */
export function copyCallerInput(
  value: unknown,
  template?: BlueprintNode,
): unknown {
  const active = new Set<object>();
  const frames: CopyFrame[] = [];
  const enter = (
    input: unknown,
    templates: readonly BlueprintNode[] | undefined,
  ): unknown => {
    if (input === null || typeof input !== 'object' || active.has(input))
      return input;
    const list = isArray(input);
    if (!list && !isPlainObject(input)) return input;
    active.add(input);
    const copy: object = list ? new Array<unknown>(input.length) : {};
    frames.push({
      source: input,
      copy,
      keys: readInputKeyOrder(input, list, templates),
      index: 0,
    });
    return copy;
  };
  const result = enter(value, template && [template]);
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
    Object.defineProperty(frame.copy, key, {
      value: enter(read, candidates),
      enumerable: descriptor.enumerable,
      writable: true,
      configurable: true,
    });
  }
  return result;
}
