import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import type { Form } from '../../../../../../../structures/state/types/form';

/**
 * Preserve initial object keys and protect initialized descendants even above a reset scope.
 * @param form - The working form.
 * @param target - The object occurrence.
 * @param value - Its private proposal.
 * @param loaded - Its accepted initial object, when supplied by the load.
 * @param protect - Protection applied recursively to each declared child.
 * @returns The replacement object, or the unchanged proposal if no part needs protection.
 */
export function protectInjectionObject(form: Form, target: number, value: unknown, loaded: Record<string, unknown> | undefined,
  protect: (form: Form, child: number | undefined, value: unknown, initial?: unknown) => unknown): unknown {
  const named = form.template[target].childByKey[form.local[target]]!;
  const proposed = isPlainObject(value) ? value : undefined;
  let result = loaded ? { ...loaded } : undefined;
  for (const [key, [local]] of named) {
    const next = proposed && getOwnProperty(proposed, key);
    const held = protect(form, form.instanceMap[target][local], next, loaded && getOwnProperty(loaded, key));
    if (held === next && !loaded) continue;
    result ??= { ...proposed };
    if (held !== undefined) setDataProperty(result, key, held);
    else delete result[key];
  }
  return result ?? value;
}
