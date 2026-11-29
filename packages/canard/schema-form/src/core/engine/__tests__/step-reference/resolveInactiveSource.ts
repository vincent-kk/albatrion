import { clone } from '@winglet/common-utils/object';

import { pointer } from './pointer';
import { readFormOutput } from './readFormOutput';
import type { InactiveResolver, State, Value } from './types';

/**
 * Resolve the replacement source using the departing instance's previous commit.
 * @param before - Last successful state of the form.
 * @param instance - Lifetime ending in this operation.
 * @param declaration - Static replacement or authored resolver.
 * @param listeners - Pure resolvers attached to that lifetime in registration order.
 * @returns Last supplied listener result, the declaration result, or absence.
 */
export function resolveInactiveSource(
  before: State | undefined,
  instance: number,
  declaration: Value,
  listeners: readonly InactiveResolver[] | undefined,
): Value {
  if (!listeners?.length && typeof declaration !== 'function')
    return declaration;
  const previous = [...(before?.committed ?? [])].find(
    ([, reading]) => reading.instance === instance,
  );
  if (!before || !previous) return undefined;
  const [dataPath] = previous;
  const rootValue = before.committed.get('')?.output;
  const inputs = {
    dataPath,
    parentValue:
      dataPath === ''
        ? null
        : readFormOutput(rootValue, pointer(dataPath, '..')),
    rootValue,
    context: before.context,
  };
  const held = readFormOutput(rootValue, dataPath);
  let result: Value;
  for (const resolver of new Set(listeners)) {
    const value = resolver(
      clone(held),
      clone(inputs),
    );
    if (value !== undefined) result = value;
  }
  if (result !== undefined) return result;
  return typeof declaration === 'function'
    ? declaration(clone(held), clone(inputs))
    : declaration;
}
