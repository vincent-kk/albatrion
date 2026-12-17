import type { FieldNodeRecord } from '../../../../../../structures/record';
import type { OccurrenceRef, ResolverInput } from '../../../../structures/contract/types/calculator';
import type { EngineBinding } from '../../../../structures/binding/types/engineBinding';
import { readResolverContext } from './readResolverContext';

/**
 * Bind each live registration to its engine lifetime and the preceding public record context.
 * @param state - Engine and record bindings at the preceding commit.
 * @param root - Form that owns the registrations.
 * @returns Resolvers in registration order per lifetime.
 */
export function readRegisteredResolvers<Self extends FieldNodeRecord<Self>>(
  state: EngineBinding<Self>, root: Self,
): readonly ResolverInput[] {
  const resolvers: ResolverInput[] = [];
  const { context, inactiveListeners } = root.runtime;
  const refs: Pick<WeakMap<object, OccurrenceRef>, 'get'> = state.binding.refs;
  for (const [record, registrations] of inactiveListeners ?? []) {
    if (record === null || typeof record !== 'object') continue;
    const ref = refs.get(record);
    if (ref === undefined) continue;
    const node = state.binding.records.get(ref);
    if (!node) continue;
    for (const listener of registrations) {
      resolvers.push({
        ref,
        resolve: (output, site) => listener(output, readResolverContext(node, site.path, context)),
      });
    }
  }
  return resolvers;
}
