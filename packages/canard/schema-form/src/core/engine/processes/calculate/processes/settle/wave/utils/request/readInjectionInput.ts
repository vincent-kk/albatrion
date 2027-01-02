import { isArray } from '@winglet/common-utils/filter';

import { DESCRIPTOR_VALUE_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import { CYCLIC } from '../../../../../structures/state/constants/cyclic';
import { isContainer } from '../../../../../structures/state/utils/values/isContainer';
import { readInjectionInputKeys } from './readInjectionInput/readInjectionInputKeys';
import type { InputField } from '../../types/inputField';

/** A container awaiting its next own key in the depth-first copy. */
interface InputFrame {
  readonly source: Readonly<Record<string, unknown>>;
  readonly copy: object;
  readonly keys: ReturnType<typeof readInjectionInputKeys>;
}

/**
 * Isolate a handler's input to an elementary write, reading recognized own keys once.
 * @param value - The proposed write.
 * @param field - Its declaration in the frozen target graph, undefined below a field.
 * @returns A private copy, or CYCLIC for a recognized back edge.
 */
export function readInjectionInput(
  value: unknown,
  field: InputField | undefined,
): unknown {
  const active = new Set<object>();
  const stack: InputFrame[] = [];
  const enter = (
    input: Readonly<Record<string, unknown>>,
    declaration?: InputField,
  ) => {
    const copy = isArray(input) ? new Array<unknown>(input.length) : {};
    active.add(input);
    stack.push({
      source: input,
      copy,
      keys: readInjectionInputKeys(input, declaration),
    });
    return copy;
  };
  if (!isContainer(value)) return value;
  const result = enter(value, field);
  while (stack.length) {
    const { source, copy, keys } = stack[stack.length - 1];
    const next = keys.next();
    if (next.done) {
      active.delete(source);
      stack.pop();
      continue;
    }
    const [key, declaration] = next.value;
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    if (!descriptor) continue;
    const child: unknown =
      DESCRIPTOR_VALUE_KEY in descriptor
        ? descriptor.value
        : descriptor.get?.call(source);
    const isChildContainer = isContainer(child);
    if (isChildContainer && active.has(child)) return CYCLIC;
    Object.defineProperty(copy, key, {
      value: isChildContainer ? enter(child, declaration) : child,
      enumerable: !isArray(copy) || descriptor.enumerable,
      writable: true,
      configurable: true,
    });
  }
  return result;
}
